import type { OpenAPIV3 } from "openapi-types";

const bearerAuth: OpenAPIV3.SecuritySchemeObject = {
  type: "http",
  scheme: "bearer",
  bearerFormat: "JWT",
  description: "Use the access token from staff MFA or shopper verification.",
};

const errorSchema: OpenAPIV3.SchemaObject = {
  type: "object",
  properties: {
    error: {
      type: "object",
      properties: {
        code: { type: "string", example: "BAD_REQUEST" },
        message: { type: "string" },
      },
      required: ["code", "message"],
    },
  },
  required: ["error"],
};

const tokenResponse: OpenAPIV3.SchemaObject = {
  type: "object",
  properties: {
    access_token: { type: "string" },
    accessToken: { type: "string" },
    refresh_token: { type: "string" },
    refreshToken: { type: "string" },
    expires_in: { type: "integer", example: 86400 },
  },
};

const channelEnum = ["Website", "WhatsApp", "Store", "Corporate"] as const;
const paymentEnum = ["Paid", "Pending", "Failed", "Refunded"] as const;
const fulfilmentEnum = [
  "New",
  "Packing",
  "Ready to pack",
  "Ready to ship",
  "Packed",
  "Shipped",
  "Delivered",
  "Cancelled",
  "Returned",
] as const;
const productThumbEnum = ["gcoin", "scoin", "sbar", "gbar", "rud", "gem", "gift"] as const;
const priceTypeEnum = ["Live-rate", "Fixed"] as const;
const documentationEnum = ["Ready", "Needs certificate"] as const;
const productStatusEnum = ["Published", "Draft"] as const;
const saleModeEnum = ["schedule", "immediate"] as const;
const productDocStatusEnum = ["Pending", "Verified", "Ready"] as const;
const certificateStatusEnum = ["Pending", "Approved", "Rejected"] as const;
const enquiryStatusEnum = ["New", "In progress", "Closed"] as const;
const metalEnum = ["Gold", "Silver"] as const;

const customer: OpenAPIV3.SchemaObject = {
  type: "object",
  properties: {
    id: { type: "string", example: "cus_abc123" },
    name: { type: "string" },
    phone: { type: "string" },
    email: { type: "string", nullable: true },
    verified: { type: "boolean" },
  },
};

const productPricing: OpenAPIV3.SchemaObject = {
  type: "object",
  properties: {
    baseMetalValue: { type: "number" },
    feesInMrp: { type: "number" },
    taxableSubtotal: { type: "number" },
    gst: { type: "number" },
    mrp: { type: "number" },
    discountAmount: { type: "number" },
    sellingPrice: { type: "number" },
  },
};

const productReadiness: OpenAPIV3.SchemaObject = {
  type: "object",
  properties: {
    basics: { type: "boolean" },
    details: { type: "boolean" },
    pricing: { type: "boolean" },
    photos: { type: "boolean" },
    certificatesWarning: { type: "boolean" },
  },
};

const product: OpenAPIV3.SchemaObject = {
  type: "object",
  properties: {
    id: { type: "string" },
    name: { type: "string" },
    sku: { type: "string", example: "BLW-GC-005" },
    category: { type: "string" },
    detailLine: { type: "string" },
    metalLine: { type: "string" },
    thumb: { type: "string", enum: [...productThumbEnum] },
    stock: { type: "integer" },
    price: { type: "number" },
    priceType: { type: "string", enum: [...priceTypeEnum] },
    packWeight: { type: "number" },
    box: { type: "string" },
    hsn: { type: "string" },
    documentation: { type: "string", enum: [...documentationEnum] },
    status: { type: "string", enum: [...productStatusEnum] },
    purity: { type: "string", nullable: true },
    metalWeightG: { type: "number", nullable: true },
    metal: { type: "string", enum: [...metalEnum], nullable: true },
    productType: { type: "string", nullable: true },
    collection: { type: "string", nullable: true },
    shortDescription: { type: "string", nullable: true },
    tags: { type: "array", items: { type: "string" } },
    featuredOnStorefront: { type: "boolean" },
    finish: { type: "string", nullable: true },
    design: { type: "string", nullable: true },
    shape: { type: "string", nullable: true },
    hallmarkRef: { type: "string", nullable: true },
    lowStockAt: { type: "integer" },
    inStock: { type: "boolean" },
    packLengthCm: { type: "number", nullable: true },
    packWidthCm: { type: "number", nullable: true },
    packHeightCm: { type: "number", nullable: true },
    convenienceFee: { type: "number" },
    packagingFee: { type: "number" },
    insuranceCost: { type: "number" },
    shippingFee: { type: "number" },
    insuranceCoveredByBilva: { type: "boolean" },
    saleEnabled: { type: "boolean" },
    discountPercent: { type: "number" },
    saleStarts: { type: "string", format: "date-time", nullable: true },
    saleEnds: { type: "string", format: "date-time", nullable: true },
    saleMode: { type: "string", enum: [...saleModeEnum] },
    metalRatePerGram: { type: "number", nullable: true },
    gstPercent: { type: "number" },
    photos: {
      type: "array",
      items: {
        type: "object",
        properties: {
          url: { type: "string" },
          caption: { type: "string", nullable: true },
          isCover: { type: "boolean" },
          sortOrder: { type: "integer" },
        },
      },
    },
    documents: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          url: { type: "string", nullable: true },
          status: { type: "string", enum: [...productDocStatusEnum] },
        },
      },
    },
    showCertificateOnPage: { type: "boolean" },
    publishTo: { type: "string", nullable: true },
    visibleInSearch: { type: "boolean" },
    wizardStep: { type: "integer", minimum: 1, maximum: 4 },
    pricing: { ...productPricing, nullable: true },
    readiness: { ...productReadiness, nullable: true },
  },
};

const orderRow: OpenAPIV3.SchemaObject = {
  type: "object",
  properties: {
    id: { type: "string", example: "BLW102436" },
    date: { type: "string" },
    customer: { type: "string" },
    phone: { type: "string" },
    item: { type: "string" },
    category: { type: "string" },
    filterCategory: { type: "string" },
    channel: { type: "string", enum: [...channelEnum] },
    total: { type: "string" },
    payment: { type: "string", enum: [...paymentEnum] },
    paymentTone: { type: "string" },
    fulfilment: { type: "string", enum: [...fulfilmentEnum] },
    fulfilmentTone: { type: "string" },
  },
};

const orderDetail: OpenAPIV3.SchemaObject = {
  type: "object",
  properties: {
    id: { type: "string" },
    date: { type: "string" },
    paymentLabel: { type: "string" },
    fulfilmentLabel: { type: "string" },
    customer: {
      type: "object",
      properties: {
        name: { type: "string" },
        phone: { type: "string" },
        email: { type: "string" },
      },
    },
    shippingAddress: { type: "string" },
    shippingAddressLines: { type: "array", items: { type: "string" } },
    pin: { type: "string" },
    deliveryNotes: { type: "string" },
    items: { type: "array", items: { type: "object", additionalProperties: true } },
    payment: { type: "object", additionalProperties: true },
    metalLock: { type: "object", additionalProperties: true },
    kyc: { type: "object", additionalProperties: true },
    history: { type: "array", items: { type: "object", additionalProperties: true } },
    staffNote: { type: "object", additionalProperties: true },
    courierName: { type: "string", nullable: true },
    trackingNumber: { type: "string", nullable: true },
    dispatchDate: { type: "string", nullable: true },
    shippingService: { type: "string", nullable: true },
    customerNote: { type: "string", nullable: true },
  },
};

const pageQuery: OpenAPIV3.ParameterObject[] = [
  {
    name: "page",
    in: "query",
    schema: { type: "integer", minimum: 1, default: 1 },
  },
  {
    name: "perPage",
    in: "query",
    schema: { type: "integer", minimum: 1, maximum: 100, default: 20 },
  },
];

const json = (schema: OpenAPIV3.SchemaObject | OpenAPIV3.ReferenceObject) => ({
  content: { "application/json": { schema } },
});

const bearer = [{ bearerAuth: [] }];

const keyHeader: OpenAPIV3.ParameterObject = {
  name: "Idempotency-Key",
  in: "header",
  required: true,
  schema: { type: "string", minLength: 8, maxLength: 80 },
  description: "New per edit or purchase. Reuse only when retrying the same write.",
};
const recipientInput: OpenAPIV3.SchemaObject = {
  type: "object",
  required: ["name", "phone"],
  properties: { name: { type: "string" }, phone: { type: "string" }, email: { type: "string" } },
};
export const bilvaOpenApiDocument: OpenAPIV3.Document = {
  openapi: "3.0.3",
  info: {
    title: "Bilva CRM API",
    version: "1.0.0",
    description:
      "Commerce API. Staff use admin/start, verify-otp and verify-mfa. Shoppers use customer/start and verify or signup.",
  },
  servers: [
    { url: "http://localhost:8400", description: "Local Docker / compose" },
    { url: "/", description: "Current host" },
  ],
  tags: [
    { name: "Auth", description: "Staff login, refresh, and session" },
    { name: "Dashboard", description: "CRM overview KPIs" },
    { name: "Orders", description: "Order list, create, fulfilment, dispatch" },
    { name: "Products", description: "Catalogue and stock-facing product APIs" },
    { name: "Customers", description: "CRM customers" },
    { name: "Inventory", description: "Stock watchlist" },
    { name: "Metal rates", description: "Gold / silver rates" },
    { name: "Certificates", description: "Product certificates" },
    { name: "Categories", description: "Product categories" },
    { name: "Enquiries", description: "Corporate enquiries" },
    { name: "Settings", description: "Workspace settings and demo seed" },
    { name: "Catalog filters", description: "Landing-page list filter groups and options" },
    { name: "Uploads", description: "Presigned uploads" },
    { name: "Notifications", description: "In-app notifications" },
  ],
  components: {
    securitySchemes: { bearerAuth },
    schemas: {
      Error: errorSchema,
      TokenResponse: tokenResponse,
      Customer: customer,
      Product: product,
      ProductPricing: productPricing,
      ProductReadiness: productReadiness,
      OrderRow: orderRow,
      OrderDetail: orderDetail,
    },
    responses: {
      Unauthorized: {
        description: "Missing or invalid access token",
        ...json({ $ref: "#/components/schemas/Error" }),
      },
      Forbidden: {
        description: "Authenticated but not staff/admin",
        ...json({ $ref: "#/components/schemas/Error" }),
      },
      NotFound: {
        description: "Resource not found",
        ...json({ $ref: "#/components/schemas/Error" }),
      },
      BadRequest: {
        description: "Validation or business-rule error",
        ...json({ $ref: "#/components/schemas/Error" }),
      },
    },
  },
  paths: {
    "/api/v1/auth/login": {
      post: {
        summary: "Disabled password sign-in",
        deprecated: true,
        responses: { 403: { description: "Use admin/start" } },
      },
    },
    "/api/v1/auth/register": {
      post: {
        tags: ["Auth"],
        summary: "Register staff user",
        security: [],
        requestBody: {
          required: true,
          ...json({
            type: "object",
            required: ["email", "password"],
            properties: {
              email: { type: "string", format: "email" },
              password: { type: "string", minLength: 8 },
              name: { type: "string" },
            },
          }),
        },
        responses: {
          "201": { description: "Created", ...json({ $ref: "#/components/schemas/TokenResponse" }) },
          "409": { description: "Email already registered", ...json({ $ref: "#/components/schemas/Error" }) },
        },
      },
    },
    "/api/v1/auth/refresh": {
      post: {
        tags: ["Auth"],
        summary: "Refresh access token",
        security: [],
        requestBody: {
          required: true,
          ...json({
            type: "object",
            properties: {
              refresh_token: { type: "string" },
              refreshToken: { type: "string" },
            },
          }),
        },
        responses: {
          "200": { description: "New tokens", ...json({ $ref: "#/components/schemas/TokenResponse" }) },
          "401": { $ref: "#/components/responses/Unauthorized" },
        },
      },
    },
    "/api/v1/auth/logout": {
      post: {
        tags: ["Auth"],
        summary: "Logout / revoke refresh token",
        security: bearer,
        requestBody: {
          required: false,
          ...json({
            type: "object",
            properties: {
              refresh_token: { type: "string" },
              refreshToken: { type: "string" },
            },
          }),
        },
        responses: {
          "200": {
            description: "Logged out",
            ...json({ type: "object", properties: { ok: { type: "boolean" } } }),
          },
        },
      },
    },
    "/api/v1/auth/me": {
      get: {
        tags: ["Auth"],
        summary: "Current staff profile",
        security: bearer,
        responses: {
          "200": {
            description: "Profile",
            ...json({
              type: "object",
              properties: {
                id: { type: "string" },
                name: { type: "string" },
                email: { type: "string" },
                role: { type: "string", enum: ["staff", "admin"] },
                avatarUrl: { type: "string", nullable: true },
                emailVerifiedAt: { type: "string", format: "date-time", nullable: true },
                createdAt: { type: "string", format: "date-time" },
              },
            }),
          },
          "401": { $ref: "#/components/responses/Unauthorized" },
        },
      },
    },

    "/api/v1/crm/dashboard/overview": {
      get: {
        tags: ["Dashboard"],
        summary: "Dashboard overview",
        security: bearer,
        responses: {
          "200": {
            description: "KPIs, chart, recent orders, inventory watch",
            ...json({ type: "object", additionalProperties: true }),
          },
        },
      },
    },

    "/api/v1/crm/orders": {
      get: {
        tags: ["Orders"],
        summary: "List orders",
        security: bearer,
        parameters: [
          { name: "q", in: "query", schema: { type: "string" }, description: "Search order id / customer" },
          { name: "fulfilment", in: "query", schema: { type: "string", enum: [...fulfilmentEnum] } },
          { name: "payment", in: "query", schema: { type: "string", enum: [...paymentEnum] } },
          { name: "category", in: "query", schema: { type: "string" } },
          { name: "channel", in: "query", schema: { type: "string", enum: [...channelEnum] } },
          { name: "from", in: "query", schema: { type: "string", format: "date" } },
          { name: "to", in: "query", schema: { type: "string", format: "date" } },
          ...pageQuery,
        ],
        responses: {
          "200": {
            description: "Paged orders + stats",
            ...json({
              type: "object",
              properties: {
                items: { type: "array", items: { $ref: "#/components/schemas/OrderRow" } },
                stats: { type: "array", items: { type: "object", additionalProperties: true } },
                total: { type: "integer" },
                page: { type: "integer" },
                perPage: { type: "integer" },
                pages: { type: "integer" },
              },
            }),
          },
        },
      },
      post: {
        tags: ["Orders"],
        summary: "Create order at the reviewed quote",
        parameters: [keyHeader],
        security: bearer,
        requestBody: {
          required: true,
          ...json({
            type: "object",
            required: ["items", "channel", "shippingAddress", "recipient", "pin", "expectedTotal"],
            properties: {
              recipient: recipientInput,
              expectedTotal: { type: "number" },
              customerId: { type: "string", description: "Existing customer pub_id" },
              customer: {
                type: "object",
                required: ["name", "phone"],
                properties: {
                  name: { type: "string" },
                  phone: { type: "string" },
                  email: { type: "string", format: "email" },
                  verified: { type: "boolean" },
                },
              },
              items: {
                type: "array",
                minItems: 1,
                items: {
                  type: "object",
                  required: ["sku", "qty"],
                  properties: {
                    sku: { type: "string" },
                    qty: { type: "integer", minimum: 1 },
                  },
                },
              },
              channel: { type: "string", enum: [...channelEnum] },
              shippingAddress: { type: "string" },
              shippingAddressLines: { type: "array", items: { type: "string" } },
              pin: { type: "string" },
              deliveryNotes: { type: "string" },
              paymentStatus: { type: "string", enum: ["Pending"] },
              packaging: { type: "number", minimum: 0 },
              insurance: { type: "number", minimum: 0 },
            },
          }),
        },
        responses: {
          "201": { description: "Created order detail", ...json({ $ref: "#/components/schemas/OrderDetail" }) },
          "400": { $ref: "#/components/responses/BadRequest" },
        },
      },
    },
    "/api/v1/crm/orders/export": {
      get: {
        tags: ["Orders"],
        summary: "Export orders CSV",
        security: bearer,
        responses: {
          "200": {
            description: "CSV download",
            content: { "text/csv": { schema: { type: "string", format: "binary" } } },
          },
        },
      },
    },
    "/api/v1/crm/orders/bulk/ready-to-pack": {
      post: {
        tags: ["Orders"],
        summary: "Bulk mark ready to pack",
        security: bearer,
        requestBody: {
          required: true,
          ...json({
            type: "object",
            required: ["orderIds"],
            properties: {
              orderIds: { type: "array", items: { type: "string" }, minItems: 1 },
              notifyCustomers: { type: "boolean" },
            },
          }),
        },
        responses: {
          "200": {
            description: "Updated count",
            ...json({
              type: "object",
              properties: {
                updated: { type: "integer" },
                orderIds: { type: "array", items: { type: "string" } },
              },
            }),
          },
        },
      },
    },
    "/api/v1/crm/orders/{orderId}": {
      get: {
        tags: ["Orders"],
        summary: "Get order detail",
        security: bearer,
        parameters: [{ name: "orderId", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": { description: "Order detail", ...json({ $ref: "#/components/schemas/OrderDetail" }) },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
    },
    "/api/v1/crm/orders/{orderId}/fulfilment": {
      patch: {
        tags: ["Orders"],
        summary: "Update fulfilment status",
        security: bearer,
        parameters: [{ name: "orderId", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          ...json({
            type: "object",
            required: ["fulfilmentStatus"],
            properties: {
              fulfilmentStatus: { type: "string", enum: [...fulfilmentEnum] },
              note: { type: "string" },
            },
          }),
        },
        responses: {
          "200": { description: "Updated order", ...json({ $ref: "#/components/schemas/OrderDetail" }) },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
    },
    "/api/v1/crm/orders/{orderId}/dispatch": {
      post: {
        tags: ["Orders"],
        summary: "Dispatch order (mark shipped)",
        security: bearer,
        parameters: [{ name: "orderId", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          ...json({
            type: "object",
            required: ["courierName", "trackingNumber", "dispatchDate", "shippingService"],
            properties: {
              courierName: { type: "string" },
              trackingNumber: { type: "string" },
              dispatchDate: { type: "string" },
              shippingService: { type: "string" },
              customerNote: { type: "string" },
              sendUpdate: { type: "boolean" },
            },
          }),
        },
        responses: {
          "200": { description: "Dispatched order", ...json({ $ref: "#/components/schemas/OrderDetail" }) },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
    },

    "/api/v1/crm/products": {
      get: {
        tags: ["Products"],
        summary: "List products",
        security: bearer,
        parameters: [
          { name: "q", in: "query", schema: { type: "string" } },
          { name: "category", in: "query", schema: { type: "string" } },
          { name: "status", in: "query", schema: { type: "string", enum: [...productStatusEnum] } },
          {
            name: "documentation",
            in: "query",
            schema: { type: "string", enum: [...documentationEnum] },
          },
          { name: "lowStockOnly", in: "query", schema: { type: "boolean" } },
          {
            name: "page",
            in: "query",
            schema: { type: "integer", minimum: 1, default: 1 },
          },
          {
            name: "perPage",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 200, default: 50 },
          },
        ],
        responses: {
          "200": {
            description: "Paged products + stats",
            ...json({
              type: "object",
              properties: {
                items: { type: "array", items: { $ref: "#/components/schemas/Product" } },
                stats: { type: "array", items: { type: "object", additionalProperties: true } },
                total: { type: "integer" },
                page: { type: "integer" },
                perPage: { type: "integer" },
                pages: { type: "integer" },
              },
            }),
          },
        },
      },
      post: {
        tags: ["Products"],
        summary: "Create product",
        security: bearer,
        requestBody: {
          required: true,
          ...json({
            type: "object",
            required: ["sku", "name", "category", "thumb", "stock", "price", "priceType"],
            properties: {
              sku: { type: "string" },
              name: { type: "string" },
              category: { type: "string" },
              detailLine: { type: "string" },
              metalLine: { type: "string" },
              thumb: { type: "string", enum: [...productThumbEnum] },
              stock: { type: "integer", minimum: 0 },
              price: { type: "number", minimum: 0 },
              priceType: { type: "string", enum: [...priceTypeEnum] },
              packWeight: { type: "number", minimum: 0 },
              box: { type: "string" },
              hsn: { type: "string" },
              documentation: { type: "string", enum: [...documentationEnum] },
              status: { type: "string", enum: [...productStatusEnum] },
              purity: { type: "string" },
              metalWeightG: { type: "number", minimum: 0 },
              metal: { type: "string", enum: [...metalEnum] },
              productType: { type: "string" },
              wizardStep: { type: "integer", minimum: 1, maximum: 4 },
            },
            additionalProperties: true,
          }),
        },
        responses: {
          "201": { description: "Created", ...json({ $ref: "#/components/schemas/Product" }) },
          "409": { description: "SKU exists", ...json({ $ref: "#/components/schemas/Error" }) },
        },
      },
    },
    "/api/v1/crm/products/export": {
      get: {
        tags: ["Products"],
        summary: "Export products CSV",
        security: bearer,
        responses: {
          "200": {
            description: "CSV download",
            content: { "text/csv": { schema: { type: "string", format: "binary" } } },
          },
        },
      },
    },
    "/api/v1/crm/products/price-preview": {
      post: {
        tags: ["Products"],
        summary: "Preview live product pricing (no save)",
        security: bearer,
        requestBody: {
          required: true,
          ...json({
            type: "object",
            required: ["metalWeightG", "metalRatePerGram"],
            properties: {
              metalWeightG: { type: "number", minimum: 0 },
              metalRatePerGram: { type: "number", minimum: 0 },
              convenienceFee: { type: "number", minimum: 0 },
              packagingFee: { type: "number", minimum: 0 },
              insuranceCost: { type: "number", minimum: 0 },
              insuranceCoveredByBilva: { type: "boolean" },
              shippingFee: { type: "number", minimum: 0 },
              discountPercent: { type: "number", minimum: 0, maximum: 100 },
              gstPercent: { type: "number", minimum: 0 },
            },
          }),
        },
        responses: {
          "200": { description: "Pricing breakdown", ...json({ $ref: "#/components/schemas/ProductPricing" }) },
        },
      },
    },
    "/api/v1/crm/products/drafts": {
      post: {
        tags: ["Products"],
        summary: "Create product draft (wizard step 1)",
        security: bearer,
        requestBody: {
          required: true,
          ...json({
            type: "object",
            required: ["metal", "name", "sku", "productType", "shortDescription"],
            properties: {
              metal: { type: "string", enum: [...metalEnum] },
              name: { type: "string" },
              sku: { type: "string" },
              productType: { type: "string" },
              collection: { type: "string" },
              shortDescription: { type: "string" },
              tags: { type: "array", items: { type: "string" } },
              featuredOnStorefront: { type: "boolean" },
              status: { type: "string", enum: ["Draft"] },
            },
          }),
        },
        responses: {
          "201": { description: "Draft created", ...json({ $ref: "#/components/schemas/Product" }) },
          "409": { description: "SKU exists", ...json({ $ref: "#/components/schemas/Error" }) },
        },
      },
    },
    "/api/v1/crm/products/drafts/{id}": {
      get: {
        tags: ["Products"],
        summary: "Get draft by pub_id or SKU",
        security: bearer,
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": {
            description: "Draft with readiness",
            ...json({
              allOf: [
                { $ref: "#/components/schemas/Product" },
                {
                  type: "object",
                  required: ["readiness"],
                  properties: { readiness: { $ref: "#/components/schemas/ProductReadiness" } },
                },
              ],
            }),
          },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
    },
    "/api/v1/crm/products/drafts/{id}/basics": {
      patch: {
        tags: ["Products"],
        summary: "Update wizard step 1 (basics)",
        security: bearer,
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          ...json({
            type: "object",
            properties: {
              metal: { type: "string", enum: [...metalEnum] },
              name: { type: "string" },
              productType: { type: "string" },
              collection: { type: "string" },
              shortDescription: { type: "string" },
              tags: { type: "array", items: { type: "string" } },
              featuredOnStorefront: { type: "boolean" },
              status: { type: "string", enum: ["Draft"] },
            },
          }),
        },
        responses: {
          "200": { description: "Updated", ...json({ $ref: "#/components/schemas/Product" }) },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
    },
    "/api/v1/crm/products/drafts/{id}/details": {
      patch: {
        tags: ["Products"],
        summary: "Update wizard step 2 (details & packaging)",
        security: bearer,
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          ...json({
            type: "object",
            properties: {
              metal: { type: "string", enum: [...metalEnum], description: "Only applied if not yet set" },
              purity: { type: "string" },
              metalWeightG: { type: "number", minimum: 0 },
              finish: { type: "string" },
              design: { type: "string" },
              shape: { type: "string" },
              hallmarkRef: { type: "string" },
              stock: { type: "integer", minimum: 0 },
              lowStockAt: { type: "number", minimum: 0 },
              inStock: { type: "boolean" },
              packWeight: { type: "number", minimum: 0 },
              packLengthCm: { type: "number", minimum: 0 },
              packWidthCm: { type: "number", minimum: 0 },
              packHeightCm: { type: "number", minimum: 0 },
            },
          }),
        },
        responses: {
          "200": { description: "Updated", ...json({ $ref: "#/components/schemas/Product" }) },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
    },
    "/api/v1/crm/products/drafts/{id}/pricing": {
      patch: {
        tags: ["Products"],
        summary: "Update wizard step 3 (fees & sale)",
        security: bearer,
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          ...json({
            type: "object",
            properties: {
              convenienceFee: { type: "number", minimum: 0 },
              packagingFee: { type: "number", minimum: 0 },
              insuranceCost: { type: "number", minimum: 0 },
              insuranceCoveredByBilva: { type: "boolean" },
              shippingFee: { type: "number", minimum: 0 },
              saleEnabled: { type: "boolean" },
              discountPercent: { type: "number", minimum: 0, maximum: 100 },
              saleStarts: { type: "string", format: "date-time", nullable: true },
              saleEnds: { type: "string", format: "date-time", nullable: true },
              saleMode: { type: "string", enum: [...saleModeEnum] },
              metalRatePerGram: { type: "number", minimum: 0 },
              gstPercent: { type: "number", minimum: 0 },
            },
          }),
        },
        responses: {
          "200": { description: "Updated with computed price", ...json({ $ref: "#/components/schemas/Product" }) },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
    },
    "/api/v1/crm/products/drafts/{id}/media": {
      patch: {
        tags: ["Products"],
        summary: "Update wizard step 4 (photos & certificates)",
        security: bearer,
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          ...json({
            type: "object",
            properties: {
              photos: {
                type: "array",
                items: {
                  type: "object",
                  required: ["url"],
                  properties: {
                    url: { type: "string" },
                    caption: { type: "string" },
                    isCover: { type: "boolean" },
                    sortOrder: { type: "integer" },
                  },
                },
              },
              documents: {
                type: "array",
                items: {
                  type: "object",
                  required: ["name", "status"],
                  properties: {
                    name: { type: "string" },
                    url: { type: "string" },
                    status: { type: "string", enum: [...productDocStatusEnum] },
                  },
                },
              },
              hallmarkRef: { type: "string" },
              showCertificateOnPage: { type: "boolean" },
              publishTo: { type: "string" },
              visibleInSearch: { type: "boolean" },
            },
          }),
        },
        responses: {
          "200": { description: "Updated", ...json({ $ref: "#/components/schemas/Product" }) },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
    },
    "/api/v1/crm/products/drafts/{id}/publish": {
      post: {
        tags: ["Products"],
        summary: "Publish draft product",
        security: bearer,
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": { description: "Published", ...json({ $ref: "#/components/schemas/Product" }) },
          "400": { description: "Not ready", ...json({ $ref: "#/components/schemas/Error" }) },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
    },
    "/api/v1/crm/products/{sku}": {
      get: {
        tags: ["Products"],
        summary: "Get product by SKU",
        security: bearer,
        parameters: [{ name: "sku", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": { description: "Product", ...json({ $ref: "#/components/schemas/Product" }) },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
      patch: {
        tags: ["Products"],
        summary: "Update product",
        security: bearer,
        parameters: [{ name: "sku", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          ...json({ type: "object", additionalProperties: true }),
        },
        responses: {
          "200": { description: "Updated", ...json({ $ref: "#/components/schemas/Product" }) },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
    },

    "/api/v1/crm/customers": {
      get: {
        tags: ["Customers"],
        summary: "List customers",
        security: bearer,
        parameters: [{ name: "q", in: "query", schema: { type: "string" } }, ...pageQuery],
        responses: {
          "200": {
            description: "Paged customers",
            ...json({
              type: "object",
              properties: {
                items: { type: "array", items: { $ref: "#/components/schemas/Customer" } },
                total: { type: "integer" },
                newToday: { type: "integer" },
                page: { type: "integer" },
                perPage: { type: "integer" },
                pages: { type: "integer" },
              },
            }),
          },
        },
      },
      post: {
        tags: ["Customers"],
        summary: "Create customer",
        security: bearer,
        requestBody: {
          required: true,
          ...json({
            type: "object",
            required: ["name", "phone"],
            properties: {
              name: { type: "string" },
              phone: { type: "string" },
              email: { type: "string", format: "email" },
              verified: { type: "boolean" },
            },
          }),
        },
        responses: {
          "201": { description: "Created", ...json({ $ref: "#/components/schemas/Customer" }) },
        },
      },
    },
    "/api/v1/crm/customers/{id}": {
      get: {
        tags: ["Customers"],
        summary: "Get customer",
        security: bearer,
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": { description: "Customer", ...json({ $ref: "#/components/schemas/Customer" }) },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
      patch: {
        tags: ["Customers"],
        summary: "Update customer",
        security: bearer,
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          ...json({
            type: "object",
            properties: {
              name: { type: "string" },
              phone: { type: "string" },
              email: { type: "string", format: "email", nullable: true },
              verified: { type: "boolean" },
            },
          }),
        },
        responses: {
          "200": { description: "Updated", ...json({ $ref: "#/components/schemas/Customer" }) },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
    },

    "/api/v1/crm/inventory": {
      get: {
        tags: ["Inventory"],
        summary: "Inventory list",
        security: bearer,
        parameters: [{ name: "lowStockOnly", in: "query", schema: { type: "boolean" } }],
        responses: {
          "200": {
            description: "Inventory items",
            ...json({
              type: "object",
              properties: {
                items: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      sku: { type: "string" },
                      name: { type: "string" },
                      category: { type: "string" },
                      stock: { type: "integer" },
                      status: { type: "string", enum: ["Low stock", "OK"] },
                      thumb: { type: "string" },
                    },
                  },
                },
              },
            }),
          },
        },
      },
    },

    "/api/v1/crm/metal-rates/seed": {
      post: {
        tags: ["Metal rates"],
        summary: "Seed default gold and silver rates",
        security: bearer,
        responses: {
          "201": {
            description: "Seed summary",
            ...json({ type: "object", additionalProperties: true }),
          },
        },
      },
    },
    "/api/v1/crm/metal-rates": {
      get: {
        tags: ["Metal rates"],
        summary: "List metal rates",
        security: bearer,
        responses: {
          "200": {
            description: "Rates",
            ...json({
              type: "object",
              properties: {
                items: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      id: { type: "string" },
                      metal: { type: "string", enum: [...metalEnum] },
                      purity: { type: "string" },
                      ratePerGram: { type: "number" },
                      currency: { type: "string" },
                      updatedBy: { type: "string", nullable: true },
                      updatedAt: { type: "string" },
                    },
                  },
                },
              },
            }),
          },
        },
      },
      put: {
        tags: ["Metal rates"],
        summary: "Upsert metal rate",
        security: bearer,
        requestBody: {
          required: true,
          ...json({
            type: "object",
            required: ["metal", "purity", "ratePerGram"],
            properties: {
              metal: { type: "string", enum: [...metalEnum] },
              purity: { type: "string", example: "24K (999)" },
              ratePerGram: { type: "number", minimum: 0 },
              currency: { type: "string", default: "INR" },
            },
          }),
        },
        responses: {
          "200": { description: "Saved rate", ...json({ type: "object", additionalProperties: true }) },
        },
      },
    },

    "/api/v1/crm/certificates": {
      get: {
        tags: ["Certificates"],
        summary: "List certificates",
        security: bearer,
        responses: {
          "200": {
            description: "Certificates",
            ...json({
              type: "object",
              properties: {
                items: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      id: { type: "string" },
                      productId: { type: "string", nullable: true },
                      sku: { type: "string", nullable: true },
                      title: { type: "string" },
                      status: { type: "string", enum: [...certificateStatusEnum] },
                      notes: { type: "string", nullable: true },
                      fileUrl: { type: "string", nullable: true },
                    },
                  },
                },
              },
            }),
          },
        },
      },
      post: {
        tags: ["Certificates"],
        summary: "Create certificate",
        security: bearer,
        requestBody: {
          required: true,
          ...json({
            type: "object",
            required: ["title"],
            properties: {
              productId: { type: "string" },
              sku: { type: "string" },
              title: { type: "string" },
              status: { type: "string", enum: [...certificateStatusEnum] },
              notes: { type: "string" },
              fileUrl: { type: "string" },
            },
          }),
        },
        responses: {
          "201": { description: "Created", ...json({ type: "object", additionalProperties: true }) },
        },
      },
    },
    "/api/v1/crm/certificates/{id}": {
      patch: {
        tags: ["Certificates"],
        summary: "Update certificate",
        security: bearer,
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          ...json({
            type: "object",
            properties: {
              title: { type: "string" },
              status: { type: "string", enum: [...certificateStatusEnum] },
              notes: { type: "string", nullable: true },
              fileUrl: { type: "string", nullable: true },
              sku: { type: "string" },
            },
          }),
        },
        responses: {
          "200": { description: "Updated", ...json({ type: "object", additionalProperties: true }) },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
    },

    "/api/v1/crm/categories": {
      get: {
        tags: ["Categories"],
        summary: "List categories",
        security: bearer,
        responses: {
          "200": {
            description: "Categories",
            ...json({
              type: "object",
              properties: {
                items: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      id: { type: "string" },
                      name: { type: "string" },
                      slug: { type: "string" },
                      sortOrder: { type: "integer" },
                    },
                  },
                },
              },
            }),
          },
        },
      },
      post: {
        tags: ["Categories"],
        summary: "Create category",
        security: bearer,
        requestBody: {
          required: true,
          ...json({
            type: "object",
            required: ["name"],
            properties: {
              name: { type: "string" },
              slug: { type: "string" },
              sortOrder: { type: "integer" },
            },
          }),
        },
        responses: {
          "201": { description: "Created", ...json({ type: "object", additionalProperties: true }) },
        },
      },
    },
    "/api/v1/crm/categories/{id}": {
      patch: {
        tags: ["Categories"],
        summary: "Update category",
        security: bearer,
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          ...json({
            type: "object",
            properties: {
              name: { type: "string" },
              slug: { type: "string" },
              sortOrder: { type: "integer" },
            },
          }),
        },
        responses: {
          "200": { description: "Updated", ...json({ type: "object", additionalProperties: true }) },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
    },

    "/api/v1/crm/enquiries": {
      get: {
        tags: ["Enquiries"],
        summary: "List corporate enquiries",
        security: bearer,
        responses: {
          "200": {
            description: "Enquiries",
            ...json({
              type: "object",
              properties: {
                items: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      id: { type: "string" },
                      companyName: { type: "string" },
                      contactName: { type: "string" },
                      email: { type: "string" },
                      phone: { type: "string", nullable: true },
                      message: { type: "string" },
                      status: { type: "string", enum: [...enquiryStatusEnum] },
                      createdAt: { type: "string" },
                    },
                  },
                },
              },
            }),
          },
        },
      },
      post: {
        tags: ["Enquiries"],
        summary: "Create enquiry",
        security: bearer,
        requestBody: {
          required: true,
          ...json({
            type: "object",
            required: ["companyName", "contactName", "email", "message"],
            properties: {
              companyName: { type: "string" },
              contactName: { type: "string" },
              email: { type: "string", format: "email" },
              phone: { type: "string" },
              message: { type: "string" },
              status: { type: "string", enum: [...enquiryStatusEnum] },
            },
          }),
        },
        responses: {
          "201": { description: "Created", ...json({ type: "object", additionalProperties: true }) },
        },
      },
    },
    "/api/v1/crm/enquiries/{id}": {
      patch: {
        tags: ["Enquiries"],
        summary: "Update enquiry",
        security: bearer,
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          ...json({
            type: "object",
            properties: {
              companyName: { type: "string" },
              contactName: { type: "string" },
              email: { type: "string", format: "email" },
              phone: { type: "string", nullable: true },
              message: { type: "string" },
              status: { type: "string", enum: [...enquiryStatusEnum] },
            },
          }),
        },
        responses: {
          "200": { description: "Updated", ...json({ type: "object", additionalProperties: true }) },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
    },

    "/api/v1/crm/settings": {
      get: {
        tags: ["Settings"],
        summary: "Workspace settings",
        security: bearer,
        responses: {
          "200": {
            description: "Settings",
            ...json({
              type: "object",
              properties: {
                name: { type: "string", example: "Bilva" },
                currency: { type: "string", example: "INR" },
                timezone: { type: "string", example: "Asia/Kolkata" },
              },
            }),
          },
        },
      },
    },
    "/api/v1/crm/seed-demo": {
      post: {
        tags: ["Settings"],
        summary: "Seed demo catalogue / orders",
        security: bearer,
        responses: {
          "200": {
            description: "Seed summary",
            ...json({
              type: "object",
              properties: {
                ok: { type: "boolean" },
                seeded: {
                  type: "object",
                  additionalProperties: { type: "integer" },
                },
              },
            }),
          },
        },
      },
    },

    "/api/v1/uploads/sign": {
      post: {
        tags: ["Uploads"],
        summary: "Create presigned upload URL",
        security: bearer,
        requestBody: {
          required: true,
          ...json({
            type: "object",
            required: ["fileName", "mimeType", "size"],
            properties: {
              fileName: { type: "string" },
              mimeType: { type: "string" },
              size: { type: "integer", minimum: 1, maximum: 52428800 },
            },
          }),
        },
        responses: {
          "200": {
            description: "Presigned URL",
            ...json({
              type: "object",
              properties: {
                fileId: { type: "string" },
                uploadUrl: { type: "string" },
                expiresAt: { type: "string", format: "date-time" },
              },
            }),
          },
        },
      },
    },
    "/api/v1/uploads/{id}/complete": {
      post: {
        tags: ["Uploads"],
        summary: "Mark upload complete",
        security: bearer,
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": { description: "File metadata", ...json({ type: "object", additionalProperties: true }) },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
    },

    "/api/v1/notifications": {
      get: {
        tags: ["Notifications"],
        summary: "List notifications",
        security: bearer,
        parameters: [
          { name: "page", in: "query", schema: { type: "integer", minimum: 1 } },
          { name: "pageSize", in: "query", schema: { type: "integer", minimum: 1 } },
          { name: "unread", in: "query", schema: { type: "boolean" } },
        ],
        responses: {
          "200": {
            description: "Paged notifications",
            ...json({
              type: "object",
              properties: {
                data: { type: "array", items: { type: "object", additionalProperties: true } },
                meta: { type: "object", additionalProperties: true },
              },
            }),
          },
        },
      },
    },
    "/api/v1/notifications/read": {
      post: {
        tags: ["Notifications"],
        summary: "Mark notifications read",
        security: bearer,
        requestBody: {
          required: true,
          ...json({
            oneOf: [
              {
                type: "object",
                required: ["ids"],
                properties: { ids: { type: "array", items: { type: "string" }, minItems: 1 } },
              },
              {
                type: "object",
                required: ["all"],
                properties: { all: { type: "boolean", enum: [true] } },
              },
            ],
          }),
        },
        responses: {
          "204": { description: "Updated" },
        },
      },
    },

    "/api/v1/catalog/filters": {
      get: {
        tags: ["Catalog filters"],
        summary: "Public landing filters (enabled only)",
        security: [],
        parameters: [
          {
            name: "surface",
            in: "query",
            schema: {
              type: "string",
              enum: ["gifting", "corporate", "coins-bars", "silver-coins-bars", "search"],
            },
          },
        ],
        responses: {
          "200": {
            description: "Enabled filter groups",
            ...json({ type: "object", additionalProperties: true }),
          },
        },
      },
    },
    "/api/v1/crm/catalog-filters": {
      get: {
        tags: ["Catalog filters"],
        summary: "List filter groups (CRM)",
        security: bearer,
        parameters: [
          {
            name: "surface",
            in: "query",
            schema: {
              type: "string",
              enum: ["gifting", "corporate", "coins-bars", "silver-coins-bars", "search"],
            },
          },
        ],
        responses: {
          "200": { description: "All groups for admin", ...json({ type: "object", additionalProperties: true }) },
        },
      },
      post: {
        tags: ["Catalog filters"],
        summary: "Create filter group",
        security: bearer,
        requestBody: {
          required: true,
          ...json({
            type: "object",
            required: ["surface", "key", "label"],
            properties: {
              surface: {
                type: "string",
                enum: ["gifting", "corporate", "coins-bars", "silver-coins-bars", "search"],
              },
              key: { type: "string" },
              label: { type: "string" },
              type: { type: "string", enum: ["checkbox", "radio", "color"] },
              note: { type: "string" },
              sortOrder: { type: "integer" },
              enabled: { type: "boolean" },
              options: {
                type: "array",
                items: {
                  type: "object",
                  required: ["label"],
                  properties: {
                    id: { type: "string" },
                    label: { type: "string" },
                    sortOrder: { type: "integer" },
                    enabled: { type: "boolean" },
                  },
                },
              },
            },
          }),
        },
        responses: {
          "201": { description: "Created", ...json({ type: "object", additionalProperties: true }) },
        },
      },
    },
    "/api/v1/crm/catalog-filters/seed": {
      post: {
        tags: ["Catalog filters"],
        summary: "Seed default landing filters",
        security: bearer,
        responses: {
          "200": { description: "Seed summary", ...json({ type: "object", additionalProperties: true }) },
        },
      },
    },
    "/api/v1/crm/catalog-filters/{id}": {
      patch: {
        tags: ["Catalog filters"],
        summary: "Update / enable / disable filter group",
        security: bearer,
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          ...json({
            type: "object",
            properties: {
              label: { type: "string" },
              type: { type: "string", enum: ["checkbox", "radio", "color"] },
              note: { type: "string", nullable: true },
              sortOrder: { type: "integer" },
              enabled: { type: "boolean" },
              options: { type: "array", items: { type: "object", additionalProperties: true } },
            },
          }),
        },
        responses: {
          "200": { description: "Updated", ...json({ type: "object", additionalProperties: true }) },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
    },
    "/api/v1/crm/catalog-filters/{id}/options": {
      post: {
        tags: ["Catalog filters"],
        summary: "Add option to filter group",
        security: bearer,
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          ...json({
            type: "object",
            required: ["label"],
            properties: {
              id: { type: "string" },
              label: { type: "string" },
              sortOrder: { type: "integer" },
              enabled: { type: "boolean" },
            },
          }),
        },
        responses: {
          "201": { description: "Option added", ...json({ type: "object", additionalProperties: true }) },
        },
      },
    },
    "/api/v1/crm/catalog-filters/{id}/options/{optionId}": {
      patch: {
        tags: ["Catalog filters"],
        summary: "Edit / enable / disable filter option",
        security: bearer,
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "string" } },
          { name: "optionId", in: "path", required: true, schema: { type: "string" } },
        ],
        requestBody: {
          required: true,
          ...json({
            type: "object",
            properties: {
              label: { type: "string" },
              sortOrder: { type: "integer" },
              enabled: { type: "boolean" },
            },
          }),
        },
        responses: {
          "200": { description: "Updated", ...json({ type: "object", additionalProperties: true }) },
        },
      },
    },
    "/api/v1/landing/content": {
      get: {
        tags: ["Landing content"],
        summary: "List enabled landing sections (public)",
        parameters: [
          {
            name: "page",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "global",
                "home",
                "gifting",
                "corporate-gifting",
                "gold-coins-and-bars",
                "silver-coins-and-bars",
                "rudraksh",
                "gemstones",
                "signature-collection",
                "best-sellers",
                "search",
                "search-discover",
                "contact",
                "faq",
                "policies",
                "privacy",
                "terms",
                "refund",
                "make-it-personal",
                "pdp-lakshmi-gold",
                "pdp-lakshmi-silver",
                "pdp-five-mukhi",
              ],
            },
          },
        ],
        responses: {
          "200": {
            description: "Enabled sections sorted by page and order",
            ...json({ type: "object", additionalProperties: true }),
          },
        },
      },
    },
    "/api/v1/catalog/products": {
      get: {
        tags: ["Landing content"],
        summary: "List available products or resolve SKUs. The search collection includes enabled categories.",
        parameters: [
          {
            name: "collection", in: "query", schema: { type: "string" },
          },
          { name: "q", in: "query", schema: { type: "string" } },
          {
            name: "skus",
            in: "query",
            schema: { type: "string" },
            description: "Comma-separated SKUs (max 50)",
          },
        ],
        responses: {
          "200": {
            description: "Published product cards in requested order",
            ...json({ type: "object", additionalProperties: true }),
          },
        },
      },
    },
    "/api/v1/crm/landing-content": {
      get: {
        tags: ["Landing content"],
        summary: "List landing sections (CRM)",
        security: bearer,
        parameters: [
          {
            name: "page",
            in: "query",
            schema: { type: "string" },
          },
        ],
        responses: {
          "200": {
            description: "All sections for admin",
            ...json({ type: "object", additionalProperties: true }),
          },
        },
      },
      post: {
        tags: ["Landing content"],
        summary: "Create landing section",
        security: bearer,
        requestBody: {
          required: true,
          ...json({
            type: "object",
            required: ["pageKey", "sectionKey", "type", "label"],
            properties: {
              pageKey: { type: "string" },
              sectionKey: { type: "string" },
              type: { type: "string" },
              label: { type: "string" },
              sortOrder: { type: "integer" },
              enabled: { type: "boolean" },
              payload: { type: "object", additionalProperties: true },
            },
          }),
        },
        responses: {
          "201": { description: "Created", ...json({ type: "object", additionalProperties: true }) },
        },
      },
    },
    "/api/v1/crm/landing-content/seed": {
      post: {
        tags: ["Landing content"],
        summary: "Seed default landing sections",
        security: bearer,
        responses: {
          "201": { description: "Seed summary", ...json({ type: "object", additionalProperties: true }) },
        },
      },
    },
    "/api/v1/crm/landing-content/{id}": {
      get: {
        tags: ["Landing content"],
        summary: "Get landing section by id",
        security: bearer,
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": { description: "Section", ...json({ type: "object", additionalProperties: true }) },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
      patch: {
        tags: ["Landing content"],
        summary: "Update landing section",
        security: bearer,
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          ...json({
            type: "object",
            properties: {
              label: { type: "string" },
              sortOrder: { type: "integer" },
              enabled: { type: "boolean" },
              type: { type: "string" },
              payload: { type: "object", additionalProperties: true },
            },
          }),
        },
        responses: {
          "200": { description: "Updated", ...json({ type: "object", additionalProperties: true }) },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
    },
  },
};
const sampleLines = { items: [{ sku: "BLW-HOME-GC", qty: 1 }] };
const otp = { channel: "email", email: "shopper@example.org" };
function operation(
  method: "get" | "post" | "patch" | "put" | "delete",
  route: string,
  summary: string,
  example?: Record<string, unknown>,
  status = 200,
) {
  const path = "/api/v1/" + route;
  const endpoint = (bilvaOpenApiDocument.paths[path] ??= {});
  const parameters: OpenAPIV3.ParameterObject[] = [...path.matchAll(/\{(\w+)\}/g)].map((m) => ({
    name: m[1],
    in: "path",
    required: true,
    schema: { type: "string" },
  }));
  if ((method === "put" && route.startsWith("account/")) || route === "account/orders") parameters.push(keyHeader);
  if (route === "crm/products/next-sku")
    parameters.push({ in: "query", name: "productType", required: true, schema: { type: "string" } });
  if (route === "auth/customer/orders")
    parameters.push({ in: "query", name: "offset", schema: { type: "integer" } });
  if (route === "delivery/webhook")
    parameters.push({ in: "header", name: "x-bilva-delivery-secret", required: true, schema: { type: "string" } });
  const publicRoute = /^(auth\/(admin|customer)\/(start|signup|verify.*)|catalog\/|enquiries|delivery\/)/.test(
    route,
  );
  endpoint[method] = {
    summary,
    tags: [route.split("/")[0]],
    parameters,
    security: publicRoute ? [] : bearer,
    ...(example
      ? {
          requestBody: {
            required: true,
            content: { "application/json": { schema: { type: "object", additionalProperties: true }, example } },
          },
        }
      : {}),
    responses: {
      [status]: { description: summary },
      400: { description: "Invalid fields" },
      401: { description: "Sign in again" },
      403: { description: "Insufficient permissions" },
      409: { description: "Refresh and review the current state" },
    },
  };
}
operation("post", "auth/admin/start", "Request a staff code", { email: "admin@example.org" });
operation("post", "auth/admin/verify-otp", "Verify staff code", { email: "admin@example.org", code: "<code>" });
operation("post", "auth/admin/verify-mfa", "Complete authenticator challenge", {
  challenge_token: "<token>",
  code: "<code>",
});
operation("post", "auth/customer/start", "Request one-time code", otp);
operation("post", "auth/customer/verify", "Verify one-time code", { ...otp, code: "<code>" });
operation("post", "auth/customer/signup", "Create shopper", { ...otp, code: "<code>", name: "Example" }, 201);
operation("get", "auth/customer/me", "Signed-in shopper");
operation("get", "auth/customer/orders", "My orders, 20 per page");
for (const name of ["bag", "wishlist", "addresses"]) operation("get", "account/" + name, "Read " + name);
operation("put", "account/bag", "Replace bag", sampleLines);
operation("put", "account/wishlist", "Replace wishlist", { skus: ["BLW-HOME-GC"] });
operation("put", "account/addresses", "Add or edit addresses by ID, retaining omitted entries", {
  items: [
    {
      label: "Home",
      fullName: "Example",
      addressLine1: "Main Road",
      city: "Hyderabad",
      state: "Telangana",
      pin: "500001",
      isDefault: true,
    },
  ],
});
operation("delete", "account/addresses/{addressId}", "Delete saved address");
operation("post", "account/quote", "Review price and availability", sampleLines);
operation(
  "post",
  "account/orders",
  "Reserve stock. Use total from the current quote",
  {
    ...sampleLines,
    expectedTotal: 100,
    termsAccepted: true,
    paymentMethod: "upi",
    recipient: { name: "Example", phone: "9999999999" },
    shippingAddress: "Main Road",
    pin: "500001",
  },
  201,
);
operation("get", "account/orders/{id}", "Read my receipt and payment state");
operation("post", "account/orders/{id}/actions", "simulate-success, simulate-failure, cancel or request-return", {
  action: "simulate-success",
});
operation("post", "crm/orders/quote", "Review staff order prices before packaging and insurance", sampleLines);
operation("post", "crm/orders/{orderId}/actions", "confirm, refund, cancel or test a simulation", {
  action: "confirm",
  reference: "external receipt",
});
operation("patch", "crm/orders/{orderId}/delivery", "Record delivery progress", { fulfilmentStatus: "Delivered" });
operation("post", "crm/orders/{orderId}/delivery/refresh", "Poll delivery partner");
operation("get", "crm/products/next-sku", "Suggest SKU");
operation("patch", "crm/inventory/{sku}", "Adjust stock", { adjustBy: 1 });
operation("put", "crm/settings", "Admin workspace settings", {
  name: "Bilva",
  currency: "INR",
  timezone: "Asia/Kolkata",
  deliveryByPartner: false,
});
operation("post", "delivery/webhook", "Partner status update", { orderId: "BLW102436", status: "Delivered" });
operation("post", "crm/landing-content/import-media", "Import landing media");
operation("get", "crm/media", "Browse uploads");
operation(
  "post",
  "crm/media/sign",
  "Sign a media upload",
  { fileName: "product.jpg", mimeType: "image/jpeg", size: 100, folder: "products" },
  201,
);
operation("post", "crm/media/{id}/complete", "Verify upload");
operation("patch", "crm/media/{id}", "Edit metadata", { alt: "Example" });
operation("delete", "crm/media/{id}", "Remove media");
operation("get", "catalog/metal-rates", "Current rates and provider source");
operation(
  "post",
  "enquiries",
  "Send enquiry",
  {
    companyName: "Example",
    contactName: "Alice",
    email: "a@example.org",
    phone: "9999999999",
    message: "Product enquiry",
    consent: true,
  },
  201,
);
operation("get", "crm/enquiries/{id}/attachment", "Download enquiry attachment");
