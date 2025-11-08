import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import { storage } from "./storage";
import type { User } from "@shared/schema";

export function setupPassport() {
  // Serialize user to session
  passport.serializeUser((user: any, done) => {
    done(null, user.id);
  });

  // Deserialize user from session
  passport.deserializeUser(async (id: string, done) => {
    try {
      const user = await storage.getUser(id);
      done(null, user);
    } catch (error) {
      done(error, null);
    }
  });

  // Google OAuth Strategy
  const googleClientId = process.env.GOOGLE_CLIENT_ID;
  const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;
  
  if (googleClientId && googleClientSecret) {
    passport.use(
      new GoogleStrategy(
        {
          clientID: googleClientId,
          clientSecret: googleClientSecret,
          callbackURL: "/api/auth/google/callback",
        },
        async (accessToken, refreshToken, profile, done) => {
          try {
            // Check if user exists by Google ID
            let user = await storage.getUserByGoogleId(profile.id);

            if (!user) {
              // Check if user exists by email
              const email = profile.emails?.[0]?.value;
              if (email) {
                user = await storage.getUserByEmail(email);
                
                // If user exists with this email, link Google account
                if (user) {
                  user = await storage.updateUser(user.id, {
                    googleId: profile.id,
                  });
                }
              }
              
              // If still no user, create new one
              if (!user) {
                const newUserData = {
                  email: email || `google_${profile.id}@placeholder.com`,
                  username: email?.split('@')[0] || `google_${profile.id}`,
                  name: profile.displayName || "Google User",
                  googleId: profile.id,
                  // No password for OAuth users - will be null by default
                  role: "admin" as const, // First user is admin
                  status: "active" as const,
                  subscriptionStatus: "trial" as const,
                  trialEndsAt: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000), // 15 days trial
                };
                
                user = await storage.createUser(newUserData);
              }
            }

            done(null, user);
          } catch (error) {
            done(error as Error, undefined);
          }
        }
      )
    );
  }
}
