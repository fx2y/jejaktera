const JSON_CONTENT = "application/json";

export const openApiSpec = {
  openapi: "3.1.0",
  info: {
    title: "Jejaktera API",
    version: "0.1.0",
  },
  paths: {
    "/wf/{type}": {
      post: {
        parameters: [
          {
            name: "type",
            in: "path",
            required: true,
            schema: { type: "string", minLength: 1 },
          },
        ],
        requestBody: {
          required: true,
          content: {
            [JSON_CONTENT]: {
              schema: { $ref: "#/components/schemas/StartWorkflowRequest" },
            },
          },
        },
        responses: {
          "200": {
            description: "start workflow",
            content: {
              [JSON_CONTENT]: {
                schema: { $ref: "#/components/schemas/StartWorkflowResponse" },
              },
            },
          },
          "400": {
            description: "invalid request payload",
            content: {
              [JSON_CONTENT]: {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
          "404": {
            description: "workflow type not found",
            content: {
              [JSON_CONTENT]: {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
        },
      },
    },
    "/wf/{id}/timeline": {
      get: {
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string", minLength: 1 },
          },
        ],
        responses: {
          "200": {
            description: "workflow timeline graph",
            content: {
              [JSON_CONTENT]: {
                schema: { $ref: "#/components/schemas/TimelineResponse" },
              },
            },
          },
          "404": {
            description: "workflow not found",
            content: {
              [JSON_CONTENT]: {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
        },
      },
    },
    "/wf/{id}/steps": {
      get: {
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string", minLength: 1 },
          },
        ],
        responses: {
          "200": {
            description: "ordered workflow step outputs",
            content: {
              [JSON_CONTENT]: {
                schema: { $ref: "#/components/schemas/StepsResponse" },
              },
            },
          },
          "404": {
            description: "workflow not found",
            content: {
              [JSON_CONTENT]: {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
        },
      },
    },
    "/artifact/{id}": {
      get: {
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "integer", minimum: 1 },
          },
        ],
        responses: {
          "200": {
            description: "artifact details",
            content: {
              [JSON_CONTENT]: {
                schema: { $ref: "#/components/schemas/ArtifactResponse" },
              },
            },
          },
          "400": {
            description: "invalid artifact id",
            content: {
              [JSON_CONTENT]: {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
          "404": {
            description: "artifact not found",
            content: {
              [JSON_CONTENT]: {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
        },
      },
    },
    "/wf/{id}/receipts": {
      get: {
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string", minLength: 1 },
          },
        ],
        responses: {
          "200": {
            description: "workflow receipts shape",
            content: {
              [JSON_CONTENT]: {
                schema: { $ref: "#/components/schemas/ReceiptsResponse" },
              },
            },
          },
          "404": {
            description: "workflow not found",
            content: {
              [JSON_CONTENT]: {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
        },
      },
    },
  },
  components: {
    schemas: {
      ErrorResponse: {
        type: "object",
        additionalProperties: false,
        required: ["error"],
        properties: {
          error: { type: "string" },
        },
      },
      StartWorkflowRequest: {
        type: "object",
        additionalProperties: false,
        required: ["receipt_id"],
        properties: {
          receipt_id: { type: "string", minLength: 1 },
          delay_ms: { type: "integer", minimum: 0, maximum: 60000 },
          workflow_id: { type: "string", minLength: 1 },
          queue_name: { type: "string", minLength: 1 },
          enqueue_options: {
            type: "object",
            additionalProperties: false,
            properties: {
              deduplication_id: { type: "string" },
              priority: { type: "integer" },
              partition_key: { type: "string" },
            },
          },
        },
      },
      StartWorkflowResponse: {
        type: "object",
        additionalProperties: false,
        required: ["workflow_id"],
        properties: {
          workflow_id: { type: "string" },
        },
      },
      WorkflowStep: {
        type: "object",
        additionalProperties: false,
        required: [
          "function_id",
          "function_name",
          "output",
          "error",
          "started_at_epoch_ms",
          "completed_at_epoch_ms",
          "child_workflow_id",
        ],
        properties: {
          function_id: { type: "integer", minimum: 0 },
          function_name: { type: "string" },
          output: {},
          error: {},
          started_at_epoch_ms: { type: ["integer", "null"] },
          completed_at_epoch_ms: { type: ["integer", "null"] },
          child_workflow_id: { type: ["string", "null"] },
        },
      },
      StepsResponse: {
        type: "object",
        additionalProperties: false,
        required: ["workflow_id", "status", "steps"],
        properties: {
          workflow_id: { type: "string" },
          status: { type: "string" },
          steps: {
            type: "array",
            items: { $ref: "#/components/schemas/WorkflowStep" },
          },
        },
      },
      TimelineAttachment: {
        type: "object",
        additionalProperties: false,
        required: ["type", "id"],
        properties: {
          type: { type: "string", enum: ["artifact", "derivation", "receipt"] },
          id: { anyOf: [{ type: "string" }, { type: "integer" }] },
        },
      },
      TimelineNode: {
        type: "object",
        additionalProperties: false,
        required: ["id", "label", "status"],
        properties: {
          id: { type: "string" },
          label: { type: "string" },
          status: { type: "string" },
          output: {},
          error: {},
          started_at_epoch_ms: { type: ["integer", "null"] },
          completed_at_epoch_ms: { type: ["integer", "null"] },
          attachments: {
            type: "array",
            items: { $ref: "#/components/schemas/TimelineAttachment" },
          },
        },
      },
      TimelineEdge: {
        type: "object",
        additionalProperties: false,
        required: ["id", "source", "target"],
        properties: {
          id: { type: "string" },
          source: { type: "string" },
          target: { type: "string" },
        },
      },
      TimelineResponse: {
        type: "object",
        additionalProperties: false,
        required: ["workflow_id", "status", "nodes", "edges"],
        properties: {
          workflow_id: { type: "string" },
          status: { type: "string" },
          nodes: {
            type: "array",
            items: { $ref: "#/components/schemas/TimelineNode" },
          },
          edges: {
            type: "array",
            items: { $ref: "#/components/schemas/TimelineEdge" },
          },
        },
      },
      ArtifactResponse: {
        type: "object",
        additionalProperties: false,
        required: ["artifact_id", "receipt_id", "root_sha256"],
        properties: {
          artifact_id: { type: "integer", minimum: 1 },
          receipt_id: { type: "string" },
          type: { type: "string" },
          title: { type: "string" },
          root_sha256: { type: "string" },
          scope: { type: "string", enum: ["priv", "team", "org"] },
          owner_id: { type: "string" },
          wf_uuid: { type: "string" },
          function_id: { type: "integer" },
          doc_id: { type: ["integer", "null"] },
          root_deriv_id: { type: ["integer", "null"] },
          receipts_blob_hash: { type: "string" },
        },
      },
      ReceiptBundle: {
        type: "object",
        additionalProperties: false,
        required: ["id", "kind", "blob_sha256", "wf_uuid", "function_id"],
        properties: {
          id: { type: "integer", minimum: 1 },
          kind: { type: "string" },
          blob_sha256: { type: "string" },
          wf_uuid: { type: "string" },
          function_id: { type: "integer" },
        },
      },
      ReceiptsResponse: {
        type: "object",
        additionalProperties: false,
        required: ["cites", "excerpts", "checks"],
        properties: {
          cites: { type: "array", items: {} },
          excerpts: { type: "array", items: {} },
          checks: { type: "array", items: {} },
          bundles: {
            type: "array",
            items: { $ref: "#/components/schemas/ReceiptBundle" },
          },
        },
      },
    },
  },
} as const;
