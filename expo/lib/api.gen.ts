// lovable-skill: expo-backend-api@14. Generated from src/routes/api/public/ by `bun run gen:api`; do not edit.
import { api, setTokenProvider } from "./lovable-api";
import { getAccessToken } from "./api-auth";

export { ApiError } from "./lovable-api";

setTokenProvider(getAccessToken);

// An enum value in a response that this build was not generated with reaches screens as this literal.
export const UNKNOWN_ENUM_VALUE = "__unknown__";

interface EnumShape {
  enum?: unknown[];
  props?: Record<string, EnumShape>;
  items?: EnumShape;
  anyOf?: Record<string, EnumShape>;
}

function _knownEnums(value: unknown, shape: EnumShape): unknown {
  if (shape.enum) return shape.enum.includes(value) ? value : UNKNOWN_ENUM_VALUE;
  if (shape.anyOf) {
    const branch = shape.anyOf[value === null ? "null" : Array.isArray(value) ? "array" : typeof value];
    return branch ? _knownEnums(value, branch) : value;
  }
  if (Array.isArray(value)) {
    const items = shape.items;
    return items ? value.map((item) => _knownEnums(item, items)) : value;
  }
  if (value !== null && typeof value === "object" && shape.props) {
    const record = value as Record<string, unknown>;
    for (const [key, prop] of Object.entries(shape.props)) {
      if (Object.prototype.hasOwnProperty.call(record, key)) record[key] = _knownEnums(record[key], prop);
    }
  }
  return value;
}

export interface CreateDownloadLinkInput {
  deliveryId: string;
}
export interface CreateDownloadLinkOutput {
  url: string;
}
export function createDownloadLink(input: CreateDownloadLinkInput): Promise<CreateDownloadLinkOutput> {
  return api.post<CreateDownloadLinkOutput>(`/api/public/download`, input);
}

export interface DeleteAccountOutput {
  deleted: boolean;
}
export function deleteAccount(): Promise<DeleteAccountOutput> {
  return api.delete<DeleteAccountOutput>(`/api/public/account`);
}

export interface GetAccountOutput {
  displayName: string;
  supportUrl: string;
  privacyUrl: string;
}
export function getAccount(): Promise<GetAccountOutput> {
  return api.get<GetAccountOutput>(`/api/public/account`);
}

export interface GetLibraryOutput {
  orders: {
    id: string;
    orderNumber: string;
    status: "pending" | "paid" | "completed" | "failed" | "refunded" | "cancelled" | "__unknown__";
    totalCents: number;
    currency: string;
    createdAt: string;
    items: string[];
  }[];
  deliveries: {
    id: string;
    productName: string;
    licenseKey: string | null;
    instructions: string;
    hasFile: boolean;
  }[];
}
export function getLibrary(): Promise<GetLibraryOutput> {
  return api.get<GetLibraryOutput>(`/api/public/library`).then((data) => _knownEnums(data, {"props":{"orders":{"items":{"props":{"status":{"enum":["pending","paid","completed","failed","refunded","cancelled"]}}}}}}) as GetLibraryOutput);
}

export interface GetProductInput {
  id: string;
}
export interface GetProductOutput {
  id: string;
  name: string;
  summary: string;
  description: string;
  priceCents: number;
  currency: string;
  imageUrl: string | null;
  featured: boolean;
  categoryName: string | null;
}
export function getProduct(input: GetProductInput): Promise<GetProductOutput> {
  const { id, ...rest } = input;
  return api.get<GetProductOutput>(`/api/public/products/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface ListProductsInput {
  q?: string;
}
export interface ListProductsOutput {
  products: {
    id: string;
    name: string;
    summary: string;
    description: string;
    priceCents: number;
    currency: string;
    imageUrl: string | null;
    featured: boolean;
    categoryName: string | null;
  }[];
}
export function listProducts(input: ListProductsInput = {}): Promise<ListProductsOutput> {
  return api.get<ListProductsOutput>(`/api/public/products` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}
