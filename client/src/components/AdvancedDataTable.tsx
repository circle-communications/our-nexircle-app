import { useState, useEffect } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Search,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Filter,
  X,
  Trash2,
  Download,
  RefreshCw,
  Send,
  ChevronDown,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Label } from "@/components/ui/label";

export interface ColumnDef<T = any> {
  key: string;
  label: string;
  sortable?: boolean;
  filterable?: boolean;
  filterType?: "text" | "select" | "number" | "date";
  filterOptions?: { label: string; value: any }[];
  render?: (value: any, row: T) => React.ReactNode;
  width?: string;
  align?: "left" | "center" | "right";
}

export interface PaginationState {
  page: number;
  perPage: number;
  total: number;
  totalPages: number;
}

export interface FilterConfig {
  field: string;
  operator: "eq" | "contains" | "gt" | "lt" | "gte" | "lte" | "notEmpty";
  value: any;
}

export interface QuickFilter {
  label: string;
  filters: FilterConfig[];
  icon?: React.ReactNode;
}

export interface RowAction<T = any> {
  label: string;
  icon?: React.ReactNode;
  onClick: (row: T) => void;
  variant?: "default" | "ghost" | "destructive";
  show?: (row: T) => boolean;
}

export interface AdvancedDataTableProps<T = any> {
  columns: ColumnDef<T>[];
  data: T[];
  pagination: PaginationState;
  isLoading?: boolean;
  searchQuery?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
  filters?: FilterConfig[];
  
  onPageChange?: (page: number) => void;
  onPerPageChange?: (perPage: number) => void;
  onSearch?: (query: string) => void;
  onSort?: (key: string, order: "asc" | "desc") => void;
  onFilterChange?: (filters: FilterConfig[]) => void;
  onRefresh?: () => void;
  isRefreshing?: boolean;
  
  emptyMessage?: string;
  showPagination?: boolean;
  showSearch?: boolean;
  showFilters?: boolean;
  rowClassName?: (row: T) => string;
  onRowClick?: (row: T) => void;
  
  // Bulk selection props
  enableBulkSelect?: boolean;
  selectedRows?: Set<string>;
  onSelectionChange?: (selectedIds: Set<string>) => void;
  getRowId?: (row: T) => string;
  onBulkDelete?: (selectedIds: string[]) => void;
  onBulkExport?: (selectedIds: string[]) => void;
  onBulkSend?: (selectedIds: string[]) => void;
  onBulkStatusUpdate?: (selectedIds: string[], status: string) => void;
  bulkStatusOptions?: { label: string; value: string }[];
  
  // Quick filters and row actions
  quickFilters?: QuickFilter[];
  rowActions?: RowAction<T>[];
}

export function AdvancedDataTable<T = any>({
  columns,
  data,
  pagination,
  isLoading = false,
  searchQuery = "",
  sortBy,
  sortOrder,
  filters = [],
  
  onPageChange,
  onPerPageChange,
  onSearch,
  onSort,
  onFilterChange,
  onRefresh,
  isRefreshing = false,
  
  emptyMessage = "No data available",
  showPagination = true,
  showSearch = true,
  showFilters = false,
  rowClassName,
  onRowClick,
  
  enableBulkSelect = false,
  selectedRows = new Set(),
  onSelectionChange,
  getRowId = (row: T) => (row as any).id,
  onBulkDelete,
  onBulkExport,
  onBulkSend,
  onBulkStatusUpdate,
  bulkStatusOptions = [],
  
  quickFilters = [],
  rowActions = [],
}: AdvancedDataTableProps<T>) {
  const [localSearchQuery, setLocalSearchQuery] = useState(searchQuery);
  const [showFilterPanel, setShowFilterPanel] = useState(false);
  const [localSelectedRows, setLocalSelectedRows] = useState<Set<string>>(selectedRows);
  const [hoveredRowId, setHoveredRowId] = useState<string | null>(null);

  // Sync local search with parent prop
  useEffect(() => {
    setLocalSearchQuery(searchQuery);
  }, [searchQuery]);

  // Debounced search - 500ms delay
  useEffect(() => {
    const timer = setTimeout(() => {
      if (onSearch && localSearchQuery !== searchQuery) {
        onSearch(localSearchQuery);
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [localSearchQuery, onSearch, searchQuery]);

  const handleSearchChange = (value: string) => {
    setLocalSearchQuery(value);
  };

  // Bulk selection handlers
  const handleSelectAll = (checked: boolean) => {
    const newSelection = new Set<string>();
    if (checked) {
      data.forEach(row => {
        newSelection.add(getRowId(row));
      });
    }
    setLocalSelectedRows(newSelection);
    onSelectionChange?.(newSelection);
  };

  const handleSelectRow = (rowId: string, checked: boolean) => {
    const newSelection = new Set(localSelectedRows);
    if (checked) {
      newSelection.add(rowId);
    } else {
      newSelection.delete(rowId);
    }
    setLocalSelectedRows(newSelection);
    onSelectionChange?.(newSelection);
  };

  const handleBulkDelete = () => {
    if (localSelectedRows.size === 0) return;
    if (window.confirm(`Are you sure you want to delete ${localSelectedRows.size} item(s)? This action cannot be undone.`)) {
      onBulkDelete?.(Array.from(localSelectedRows));
      setLocalSelectedRows(new Set());
      onSelectionChange?.(new Set());
    }
  };

  const handleBulkExport = () => {
    if (localSelectedRows.size === 0) return;
    onBulkExport?.(Array.from(localSelectedRows));
  };

  const handleBulkSend = () => {
    if (localSelectedRows.size === 0) return;
    if (window.confirm(`Send ${localSelectedRows.size} item(s) via email?`)) {
      onBulkSend?.(Array.from(localSelectedRows));
      setLocalSelectedRows(new Set());
      onSelectionChange?.(new Set());
    }
  };

  const handleBulkStatusUpdate = (status: string) => {
    if (localSelectedRows.size === 0) return;
    if (window.confirm(`Update ${localSelectedRows.size} item(s) to status "${status}"?`)) {
      onBulkStatusUpdate?.(Array.from(localSelectedRows), status);
      setLocalSelectedRows(new Set());
      onSelectionChange?.(new Set());
    }
  };

  const isAllSelected = data.length > 0 && data.every(row => localSelectedRows.has(getRowId(row)));
  const isSomeSelected = data.some(row => localSelectedRows.has(getRowId(row))) && !isAllSelected;

  const handleAddFilter = (filter: FilterConfig) => {
    if (!onFilterChange) return;
    const newFilters = [...filters, filter];
    onFilterChange(newFilters);
    setShowFilterPanel(false);
  };

  const handleRemoveFilter = (index: number) => {
    if (!onFilterChange) return;
    const newFilters = filters.filter((_, i) => i !== index);
    onFilterChange(newFilters);
  };

  const handleClearAllFilters = () => {
    if (!onFilterChange) return;
    onFilterChange([]);
  };

  const handleQuickFilter = (quickFilter: QuickFilter) => {
    if (!onFilterChange) return;
    onFilterChange(quickFilter.filters);
  };

  const isQuickFilterActive = (quickFilter: QuickFilter) => {
    if (filters.length !== quickFilter.filters.length) return false;
    return quickFilter.filters.every((qf, index) => {
      const activeFilter = filters[index];
      return activeFilter && 
             activeFilter.field === qf.field && 
             activeFilter.operator === qf.operator && 
             activeFilter.value === qf.value;
    });
  };

  const getFilterableColumns = () => {
    return columns.filter(col => col.filterable);
  };

  const handleSort = (key: string) => {
    if (!onSort) return;
    
    if (sortBy === key) {
      onSort(key, sortOrder === "asc" ? "desc" : "asc");
    } else {
      onSort(key, "asc");
    }
  };

  const getSortIcon = (key: string) => {
    if (sortBy !== key) {
      return <ArrowUpDown className="ml-2 h-4 w-4" />;
    }
    if (sortOrder === "asc") {
      return <ArrowUp className="ml-2 h-4 w-4" />;
    }
    return <ArrowDown className="ml-2 h-4 w-4" />;
  };

  const renderCellValue = (column: ColumnDef<T>, row: T) => {
    const value = (row as any)[column.key];
    
    if (column.render) {
      return column.render(value, row);
    }
    
    if (value === null || value === undefined) {
      return <span className="text-muted-foreground">—</span>;
    }
    
    return value;
  };

  const getTextAlign = (align?: "left" | "center" | "right") => {
    switch (align) {
      case "center":
        return "text-center";
      case "right":
        return "text-right";
      default:
        return "text-left";
    }
  };

  return (
    <div className="space-y-4">
      {/* Search and Filter Bar */}
      {(showSearch || showFilters || onRefresh) && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 flex-1">
              {showSearch && (
                <div className="relative flex-1 max-w-md">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search..."
                    value={localSearchQuery}
                    onChange={(e) => handleSearchChange(e.target.value)}
                    className="pl-9"
                    data-testid="input-search"
                  />
                </div>
              )}
              {onRefresh && (
                <Button
                  variant="outline"
                  size="default"
                  onClick={onRefresh}
                  disabled={isRefreshing || isLoading}
                  data-testid="button-refresh-data"
                >
                  <RefreshCw className={`h-4 w-4 mr-2 ${isRefreshing ? 'animate-spin' : ''}`} />
                  <span className="hidden sm:inline">Refresh</span>
                </Button>
              )}
            </div>
            
            {showFilters && (
            <Popover open={showFilterPanel} onOpenChange={setShowFilterPanel}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  size="default"
                  data-testid="button-filters"
                >
                  <Filter className="mr-2 h-4 w-4" />
                  Filters
                  {filters.length > 0 && (
                    <Badge variant="secondary" className="ml-2">
                      {filters.length}
                    </Badge>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-80" align="end">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="font-medium text-sm">Add Filter</h4>
                    {filters.length > 0 && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={handleClearAllFilters}
                        data-testid="button-clear-filters"
                      >
                        Clear all
                      </Button>
                    )}
                  </div>
                  <div className="space-y-3">
                    {getFilterableColumns().map((column) => (
                      <div key={column.key} className="space-y-2">
                        <Label className="text-xs">{column.label}</Label>
                        {column.filterType === "select" && column.filterOptions ? (
                          <Select
                            onValueChange={(value) => {
                              handleAddFilter({
                                field: column.key,
                                operator: "eq",
                                value,
                              });
                            }}
                          >
                            <SelectTrigger data-testid={`select-filter-${column.key}`}>
                              <SelectValue placeholder="Select value..." />
                            </SelectTrigger>
                            <SelectContent>
                              {column.filterOptions.map((option) => (
                                <SelectItem key={option.value} value={option.value}>
                                  {option.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        ) : (
                          <Input
                            placeholder={`Filter by ${column.label.toLowerCase()}...`}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                const value = e.currentTarget.value;
                                if (value) {
                                  handleAddFilter({
                                    field: column.key,
                                    operator: "contains",
                                    value,
                                  });
                                  e.currentTarget.value = "";
                                }
                              }
                            }}
                            data-testid={`input-filter-${column.key}`}
                          />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </PopoverContent>
            </Popover>
          )}
          </div>

          {/* Quick Filters */}
          {quickFilters.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-muted-foreground font-medium">Quick filters:</span>
              {quickFilters.map((quickFilter, index) => (
                <Button
                  key={index}
                  variant={isQuickFilterActive(quickFilter) ? "default" : "outline"}
                  size="sm"
                  onClick={() => handleQuickFilter(quickFilter)}
                  data-testid={`button-quick-filter-${index}`}
                  className="gap-1.5"
                >
                  {quickFilter.icon}
                  {quickFilter.label}
                </Button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Active Filters */}
      {filters.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground">Active filters:</span>
          {filters.map((filter, index) => {
            const column = columns.find(c => c.key === filter.field);
            const displayValue = column?.filterOptions?.find(opt => opt.value === filter.value)?.label || filter.value;
            return (
              <Badge
                key={index}
                variant="secondary"
                className="gap-1"
                data-testid={`badge-filter-${index}`}
              >
                <span className="text-xs">
                  {column?.label}: {displayValue}
                </span>
                <button
                  onClick={() => handleRemoveFilter(index)}
                  className="ml-1 hover:text-destructive"
                  data-testid={`button-remove-filter-${index}`}
                >
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            );
          })}
        </div>
      )}

      {/* Bulk Actions Toolbar */}
      {enableBulkSelect && localSelectedRows.size > 0 && (
        <Card className="p-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium">
                {localSelectedRows.size} item{localSelectedRows.size !== 1 ? 's' : ''} selected
              </span>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {onBulkSend && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleBulkSend}
                  data-testid="button-bulk-send"
                >
                  <Send className="h-4 w-4 mr-2" />
                  Send Selected
                </Button>
              )}
              {onBulkStatusUpdate && bulkStatusOptions.length > 0 && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="sm" data-testid="button-bulk-status">
                      Update Status
                      <ChevronDown className="h-4 w-4 ml-2" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {bulkStatusOptions.map((option) => (
                      <DropdownMenuItem
                        key={option.value}
                        onClick={() => handleBulkStatusUpdate(option.value)}
                        data-testid={`menu-bulk-status-${option.value}`}
                      >
                        {option.label}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
              {onBulkExport && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleBulkExport}
                  data-testid="button-bulk-export"
                >
                  <Download className="h-4 w-4 mr-2" />
                  Export Selected
                </Button>
              )}
              {onBulkDelete && (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={handleBulkDelete}
                  data-testid="button-bulk-delete"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete Selected
                </Button>
              )}
            </div>
          </div>
        </Card>
      )}

      {/* Table */}
      <div className="rounded-md border overflow-x-auto">
        <Table className="min-w-[600px]">
          <TableHeader>
            <TableRow>
              {enableBulkSelect && (
                <TableHead className="w-12">
                  <Checkbox
                    checked={isAllSelected}
                    onCheckedChange={handleSelectAll}
                    aria-label="Select all"
                    data-testid="checkbox-select-all"
                    className={isSomeSelected ? "data-[state=checked]:bg-primary/50" : ""}
                  />
                </TableHead>
              )}
              {columns.map((column) => (
                <TableHead
                  key={column.key}
                  className={getTextAlign(column.align)}
                  style={{ width: column.width }}
                  data-testid={`header-${column.key}`}
                >
                  {column.sortable ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleSort(column.key)}
                      className="h-8 -ml-3"
                      data-testid={`button-sort-${column.key}`}
                    >
                      {column.label}
                      {getSortIcon(column.key)}
                    </Button>
                  ) : (
                    column.label
                  )}
                </TableHead>
              ))}
              {rowActions.length > 0 && (
                <TableHead className="w-24">
                  <span className="sr-only">Actions</span>
                </TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: Math.min(pagination.perPage, 10) }).map((_, index) => (
                <TableRow 
                  key={`skeleton-${index}`}
                  className="animate-pulse"
                  style={{ animationDelay: `${index * 50}ms` }}
                >
                  {enableBulkSelect && (
                    <TableCell>
                      <Skeleton className="h-5 w-5 bg-muted/60" />
                    </TableCell>
                  )}
                  {columns.map((column, colIndex) => (
                    <TableCell key={column.key}>
                      <Skeleton 
                        className="h-5 bg-muted/60" 
                        style={{ 
                          width: colIndex === 0 ? '70%' : colIndex === columns.length - 1 ? '50%' : '85%',
                          animationDelay: `${(index * 50) + (colIndex * 25)}ms`
                        }}
                      />
                    </TableCell>
                  ))}
                  {rowActions.length > 0 && (
                    <TableCell>
                      <div className="flex gap-1 justify-end">
                        <Skeleton className="h-8 w-8 rounded-md bg-muted/60" />
                        <Skeleton className="h-8 w-8 rounded-md bg-muted/60" />
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))
            ) : data.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={(enableBulkSelect ? 1 : 0) + columns.length + (rowActions.length > 0 ? 1 : 0)}
                  className="h-24 text-center"
                >
                  <div className="flex flex-col items-center justify-center text-muted-foreground">
                    <p data-testid="text-empty-message">{emptyMessage}</p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              data.map((row, index) => {
                const rowId = getRowId(row);
                const isSelected = localSelectedRows.has(rowId);
                const isHovered = hoveredRowId === rowId;
                const visibleActions = rowActions.filter(action => !action.show || action.show(row));
                
                return (
                  <TableRow
                    key={index}
                    className={`${rowClassName?.(row) || ""} ${
                      onRowClick ? "cursor-pointer" : ""
                    } transition-colors group`}
                    data-testid={`row-${index}`}
                    onMouseEnter={() => setHoveredRowId(rowId)}
                    onMouseLeave={() => setHoveredRowId(null)}
                  >
                    {enableBulkSelect && (
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <Checkbox
                          checked={isSelected}
                          onCheckedChange={(checked) => handleSelectRow(rowId, checked as boolean)}
                          aria-label={`Select row ${index + 1}`}
                          data-testid={`checkbox-row-${index}`}
                        />
                      </TableCell>
                    )}
                    {columns.map((column) => (
                      <TableCell
                        key={column.key}
                        className={getTextAlign(column.align)}
                        data-testid={`cell-${column.key}-${index}`}
                        onClick={() => onRowClick?.(row)}
                      >
                        {renderCellValue(column, row)}
                      </TableCell>
                    ))}
                    {rowActions.length > 0 && (
                      <TableCell 
                        onClick={(e) => e.stopPropagation()}
                        onFocusCapture={() => setHoveredRowId(rowId)}
                        onBlurCapture={(e) => {
                          // Only clear hover if focus is leaving the cell entirely
                          if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                            setHoveredRowId(null);
                          }
                        }}
                      >
                        <div className={`flex items-center justify-end gap-1 transition-opacity duration-200 sm:opacity-0 sm:group-hover:opacity-100 opacity-100`}>
                          {visibleActions.map((action, actionIndex) => (
                            <Button
                              key={actionIndex}
                              variant={action.variant || "ghost"}
                              size="icon"
                              onClick={(e) => {
                                e.stopPropagation();
                                action.onClick(row);
                              }}
                              data-testid={`button-row-action-${actionIndex}-${index}`}
                              className="h-8 w-8"
                            >
                              {action.icon}
                              <span className="sr-only">{action.label}</span>
                            </Button>
                          ))}
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      {showPagination && (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-sm text-muted-foreground text-center sm:text-left" data-testid="text-pagination-info">
            Showing {data.length === 0 ? 0 : (pagination.page - 1) * pagination.perPage + 1} to{" "}
            {Math.min(pagination.page * pagination.perPage, pagination.total)} of{" "}
            {pagination.total} results
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6">
            <div className="flex items-center gap-2">
              <span className="text-sm hidden sm:inline">Rows per page:</span>
              <Select
                value={pagination.perPage.toString()}
                onValueChange={(value) => onPerPageChange?.(parseInt(value))}
              >
                <SelectTrigger className="w-20" data-testid="select-per-page">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="10">10</SelectItem>
                  <SelectItem value="25">25</SelectItem>
                  <SelectItem value="50">50</SelectItem>
                  <SelectItem value="100">100</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon"
                onClick={() => onPageChange?.(1)}
                disabled={pagination.page === 1 || isLoading}
                data-testid="button-first-page"
                className="hidden sm:flex"
              >
                <ChevronsLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                onClick={() => onPageChange?.(pagination.page - 1)}
                disabled={pagination.page === 1 || isLoading}
                data-testid="button-prev-page"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              
              <div className="flex items-center gap-2 px-2 sm:px-4">
                <span className="text-sm" data-testid="text-current-page">
                  {pagination.page} / {pagination.totalPages || 1}
                </span>
              </div>

              <Button
                variant="outline"
                size="icon"
                onClick={() => onPageChange?.(pagination.page + 1)}
                disabled={pagination.page >= pagination.totalPages || isLoading}
                data-testid="button-next-page"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                onClick={() => onPageChange?.(pagination.totalPages)}
                disabled={pagination.page >= pagination.totalPages || isLoading}
                data-testid="button-last-page"
                className="hidden sm:flex"
              >
                <ChevronsRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
