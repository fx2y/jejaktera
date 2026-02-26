export const openApiSpec = {
  openapi: "3.1.0",
  info: {
    title: "Jejaktera API",
    version: "0.1.0",
  },
  paths: {
    "/healthz": {
      get: {
        responses: {
          "200": {
            description: "health status",
          },
        },
      },
    },
    "/api/workflows/ingest": {
      post: {
        responses: {
          "200": {
            description: "started workflow",
          },
        },
      },
    },
    "/api/workflows/{workflowId}": {
      get: {
        responses: {
          "200": {
            description: "workflow status",
          },
        },
      },
    },
    "/api/timeline": {
      get: {
        responses: {
          "200": {
            description: "dbos workflow timeline",
          },
        },
      },
    },
    "/api/search": {
      get: {
        responses: {
          "200": {
            description: "hybrid search results",
          },
        },
      },
    },
  },
} as const;
