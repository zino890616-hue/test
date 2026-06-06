// 万能导入系统 V2 - 类型定义

// ============ 解析规则类型 ============

// 字段映射
export interface FieldMapping {
  source: string; // 源列名/索引
  target: string; // 目标字段名
  defaultValue?: string;
  required?: boolean;
  transform?: string; // 转换规则
  confidence?: number; // AI 置信度 (0-1)
}

// 数据区域配置
export interface DataRegionConfig {
  startRow?: number;
  endRow?: number;
  startCol?: number;
  endCol?: number;
}

// 尾部信息提取规则
export interface FooterRule {
  enabled: boolean;
  patterns: Array<{
    field: string;
    pattern: string; // 正则表达式
    rowIndex?: number;
    colIndex?: number;
  }>;
}

// 跨行聚合规则
export interface AggregationRule {
  enabled: boolean;
  groupByField: string; // 聚合依据字段
  sharedFields: string[]; // 共享字段（如收货人信息）
}

// 矩阵转置规则
export interface MatrixTransposeRule {
  enabled: boolean;
  headerRow: number; // 矩阵头行
  keyColumns: string[]; // 关键列（如 SKU 名称）
  valueField: string; // 值字段（如数量）
  transposeType?: 'stores' | 'dates' | 'custom';
}

// 卡片解析规则
export interface CardParsingRule {
  enabled: boolean;
  boundaryPattern: string; // 卡片边界正则
  cardStructure?: {
    titleRow?: boolean;
    infoRows?: number; // 信息行数
    tableStartRow?: number;
  };
}

// 多 Sheet 配置
export interface MultiSheetConfig {
  enabled: boolean;
  sheetNames?: string[]; // 指定 sheet 名称，空则全部
}

// 文本解析规则
export interface TextParsingRule {
  enabled: boolean;
  recordSeparator: string; // 记录分隔符正则
  fieldPatterns: Array<{
    field: string;
    pattern: string; // 字段提取正则
    group?: number; // 捕获组索引
  }>;
}

// 复合单元格拆分
export interface CompoundCellRule {
  enabled: boolean;
  separator: string; // 分隔符（如 \n）
  itemPattern: string; // 物品模式正则（如 "名称x数量"）
}

// 解析规则主结构
export interface ParsingRule {
  id?: string;
  name: string;
  description: string;
  fileType: 'excel' | 'word' | 'pdf' | 'auto';
  skipRows?: number;
  headerRowIndex?: number;
  dataRegion?: DataRegionConfig;
  fieldMappings: FieldMapping[];
  footerExtraction?: FooterRule;
  aggregation?: AggregationRule;
  matrixTranspose?: MatrixTransposeRule;
  cardParsing?: CardParsingRule;
  multiSheet?: MultiSheetConfig;
  textParsing?: TextParsingRule;
  compoundCell?: CompoundCellRule;
  createdAt?: Date;
  updatedAt?: Date;
}

// ============ 订单数据类型 ============

// SKU 物品行
export interface OrderItem {
  id?: string;
  skuCode: string;
  skuName: string;
  quantity: number;
  spec?: string;
  remark?: string;
}

// 订单（出库单/运单）
export interface Order {
  id?: string;
  externalCode?: string;
  storeName?: string;
  receiverName?: string;
  receiverPhone?: string;
  receiverAddress?: string;
  remark?: string;
  items: OrderItem[];
  createdAt?: Date;
  updatedAt?: Date;
}

// 预览行（扁平化，用于表格显示）
export interface PreviewRow {
  _rowIndex: number;
  _errors: RowError[];
  _duplicateOf?: number;
  externalCode?: string;
  storeName?: string;
  receiverName?: string;
  receiverPhone?: string;
  receiverAddress?: string;
  skuCode: string;
  skuName: string;
  quantity: number;
  spec?: string;
  remark?: string;
}

// 行错误
export interface RowError {
  field: string;
  message: string;
  type: 'required' | 'format' | 'range' | 'duplicate';
}

// ============ 解析进度类型 ============

export interface ParseProgress {
  stage: 'uploading' | 'parsing' | 'validating' | 'complete';
  percent: number;
  current: number;
  total: number;
  message: string;
}

// ============ API 响应类型 ============

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
