export const openApiSpec = {
  openapi: "3.1.0",
  info: {
    title: "Jejaktera API",
    version: "0.1.0",
  },
  paths: {
    "/wf/{type}": {
      post: {
        responses: {
          "200": {
            description: "start workflow",
          },
        },
      },
    },
    "/wf/{id}/timeline": {
      get: {
        responses: {
          "200": {
            description: "workflow timeline graph",
          },
        },
      },
    },
    "/wf/{id}/steps": {
      get: {
        responses: {
          "200": {
            description: "ordered workflow step outputs",
          },
        },
      },
    },
    "/artifact/{id}": {
      get: {
        responses: {
          "200": {
            description: "artifact details",
          },
        },
      },
    },
    "/wf/{id}/receipts": {
      get: {
        responses: {
          "200": {
            description: "workflow receipts shape",
          },
        },
      },
    },
  },
} as const;
