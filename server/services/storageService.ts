import { Client as ObjectStorageClient } from "@replit/object-storage";
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand, HeadBucketCommand } from "@aws-sdk/client-s3";
import fs from "fs";
import path from "path";
import crypto from "crypto";

export type StorageProviderType = "replit" | "aws_s3" | "cloudflare_r2" | "digitalocean_spaces" | "local";

export interface StorageConfig {
  accessKeyId?: string;
  secretAccessKey?: string;
  bucket?: string;
  region?: string;
  endpoint?: string;
  accountId?: string;
  uploadDir?: string;
}

export interface UploadResult {
  success: boolean;
  url?: string;
  key?: string;
  error?: string;
}

export interface StorageProvider {
  upload(file: Buffer, filename: string, contentType: string): Promise<UploadResult>;
  delete(key: string): Promise<boolean>;
  getUrl(key: string): string;
  testConnection(): Promise<{ success: boolean; error?: string }>;
}

class ReplitStorageProvider implements StorageProvider {
  private client: ObjectStorageClient;

  constructor() {
    this.client = new ObjectStorageClient();
  }

  async upload(file: Buffer, filename: string, contentType: string): Promise<UploadResult> {
    try {
      const key = `logo-${Date.now()}-${filename}`;
      await this.client.uploadFromBytes(key, file);
      return {
        success: true,
        url: `/public-objects/${key}`,
        key,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : "Upload failed",
      };
    }
  }

  async delete(key: string): Promise<boolean> {
    try {
      await this.client.delete(key);
      return true;
    } catch (error) {
      console.error("Failed to delete file:", error);
      return false;
    }
  }

  getUrl(key: string): string {
    return `/public-objects/${key}`;
  }

  async testConnection(): Promise<{ success: boolean; error?: string }> {
    try {
      await this.client.list();
      return { success: true };
    } catch (error) {
      return { 
        success: false, 
        error: error instanceof Error ? error.message : "Connection failed" 
      };
    }
  }
}

class S3StorageProvider implements StorageProvider {
  private client: S3Client;
  private bucket: string;
  private endpoint?: string;
  private region: string;

  constructor(config: StorageConfig, providerType: "aws_s3" | "cloudflare_r2" | "digitalocean_spaces") {
    this.bucket = config.bucket || "";
    this.region = config.region || "us-east-1";
    
    let endpoint: string | undefined;
    
    if (providerType === "cloudflare_r2" && config.accountId) {
      endpoint = `https://${config.accountId}.r2.cloudflarestorage.com`;
    } else if (providerType === "digitalocean_spaces" && config.region) {
      endpoint = `https://${config.region}.digitaloceanspaces.com`;
    } else if (config.endpoint) {
      endpoint = config.endpoint;
    }
    
    this.endpoint = endpoint;
    
    this.client = new S3Client({
      region: this.region,
      endpoint,
      credentials: {
        accessKeyId: config.accessKeyId || "",
        secretAccessKey: config.secretAccessKey || "",
      },
      forcePathStyle: providerType === "cloudflare_r2",
    });
  }

  async upload(file: Buffer, filename: string, contentType: string): Promise<UploadResult> {
    try {
      const key = `uploads/${Date.now()}-${filename}`;
      
      await this.client.send(new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: file,
        ContentType: contentType,
      }));

      const url = this.getUrl(key);
      
      return {
        success: true,
        url,
        key,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : "Upload failed",
      };
    }
  }

  async delete(key: string): Promise<boolean> {
    try {
      await this.client.send(new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: key,
      }));
      return true;
    } catch (error) {
      console.error("Failed to delete file:", error);
      return false;
    }
  }

  getUrl(key: string): string {
    if (this.endpoint) {
      return `${this.endpoint}/${this.bucket}/${key}`;
    }
    return `https://${this.bucket}.s3.${this.region}.amazonaws.com/${key}`;
  }

  async testConnection(): Promise<{ success: boolean; error?: string }> {
    try {
      await this.client.send(new HeadBucketCommand({ Bucket: this.bucket }));
      return { success: true };
    } catch (error) {
      return { 
        success: false, 
        error: error instanceof Error ? error.message : "Connection failed" 
      };
    }
  }
}

class LocalStorageProvider implements StorageProvider {
  private uploadDir: string;
  private baseUrl: string;

  constructor(config: StorageConfig) {
    this.uploadDir = config.uploadDir || "./uploads";
    this.baseUrl = "/uploads";
    
    if (!fs.existsSync(this.uploadDir)) {
      fs.mkdirSync(this.uploadDir, { recursive: true });
    }
  }

  async upload(file: Buffer, filename: string, contentType: string): Promise<UploadResult> {
    try {
      const uniqueFilename = `${Date.now()}-${filename}`;
      const filePath = path.join(this.uploadDir, uniqueFilename);
      
      await fs.promises.writeFile(filePath, file);
      
      return {
        success: true,
        url: `${this.baseUrl}/${uniqueFilename}`,
        key: uniqueFilename,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : "Upload failed",
      };
    }
  }

  async delete(key: string): Promise<boolean> {
    try {
      const filePath = path.join(this.uploadDir, key);
      await fs.promises.unlink(filePath);
      return true;
    } catch (error) {
      console.error("Failed to delete file:", error);
      return false;
    }
  }

  getUrl(key: string): string {
    return `${this.baseUrl}/${key}`;
  }

  async testConnection(): Promise<{ success: boolean; error?: string }> {
    try {
      if (!fs.existsSync(this.uploadDir)) {
        fs.mkdirSync(this.uploadDir, { recursive: true });
      }
      
      const testFile = path.join(this.uploadDir, ".test");
      await fs.promises.writeFile(testFile, "test");
      await fs.promises.unlink(testFile);
      
      return { success: true };
    } catch (error) {
      return { 
        success: false, 
        error: error instanceof Error ? error.message : "Connection failed" 
      };
    }
  }
}

function validateS3Config(config: StorageConfig | undefined, provider: string): void {
  if (!config) {
    throw new Error(`${provider} configuration is required`);
  }
  if (!config.accessKeyId || config.accessKeyId.trim() === "") {
    throw new Error(`${provider} requires an Access Key ID`);
  }
  if (!config.secretAccessKey || config.secretAccessKey.trim() === "") {
    throw new Error(`${provider} requires a Secret Access Key`);
  }
  if (!config.bucket || config.bucket.trim() === "") {
    throw new Error(`${provider} requires a Bucket name`);
  }
}

export function createStorageProvider(
  providerType: StorageProviderType,
  config?: StorageConfig
): StorageProvider {
  switch (providerType) {
    case "replit":
      return new ReplitStorageProvider();
    
    case "aws_s3":
      validateS3Config(config, "AWS S3");
      return new S3StorageProvider(config!, "aws_s3");
    
    case "cloudflare_r2":
      validateS3Config(config, "Cloudflare R2");
      if (!config!.accountId || config!.accountId.trim() === "") {
        throw new Error("Cloudflare R2 requires an Account ID");
      }
      return new S3StorageProvider(config!, "cloudflare_r2");
    
    case "digitalocean_spaces":
      validateS3Config(config, "DigitalOcean Spaces");
      if (!config!.region || config!.region.trim() === "") {
        throw new Error("DigitalOcean Spaces requires a Region");
      }
      return new S3StorageProvider(config!, "digitalocean_spaces");
    
    case "local":
      return new LocalStorageProvider(config || {});
    
    default:
      return new ReplitStorageProvider();
  }
}

export async function getStorageProviderForTenant(tenantId: string, storage: any): Promise<StorageProvider> {
  try {
    const settings = await storage.getCompanySettingsByTenantId(tenantId);
    
    if (!settings) {
      return new ReplitStorageProvider();
    }
    
    const providerType = (settings.storageProvider || "replit") as StorageProviderType;
    const config = settings.storageConfig as StorageConfig | null;
    
    return createStorageProvider(providerType, config || undefined);
  } catch (error) {
    console.error("Error getting storage provider:", error);
    return new ReplitStorageProvider();
  }
}
