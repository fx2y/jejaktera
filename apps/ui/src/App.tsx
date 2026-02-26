import React, { useState, useEffect, useCallback } from "react";
import type { FC } from "react";
import ReactFlow, { Background, Controls, MiniMap, useNodesState, useEdgesState } from "reactflow";
import type { Node, Edge } from "reactflow";
import "reactflow/dist/style.css";

import { applyDagreLayout } from "./utils/dagreLayout.js";
import { transformTimelineToFlow } from "./adapters/graphTransform.js";

const TABS = ["Web", "Docs", "Slides", "Sheets", "Research", "Swarm"];

interface AppConfig {
  apiBaseUrl: string;
}

declare global {
  interface Window {
    __APP_CONFIG__?: AppConfig;
  }
}

const config: AppConfig = window.__APP_CONFIG__ || { apiBaseUrl: "http://127.0.0.1:18081" };

type ViewState = "idle" | "loading" | "success" | "error";

const App: FC = () => {
  const [activeTab, setActiveTab] = useState("Swarm");
  const [activeWorkflowId, setActiveWorkflowId] = useState<string | null>(null);
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [selectedNode, setSelectedNode] = useState<any>(null);
  const [artifacts] = useState<any[]>([]);
  const [receipts, setReceipts] = useState<any>(null);
  const [state, setState] = useState<ViewState>("idle");

  const startWorkflow = async () => {
    try {
      setState("loading");
      const res = await fetch(`${config.apiBaseUrl}/wf/ingest`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ receipt_id: `ui-${Date.now()}`, delay_ms: 300 }),
      });
      const data = await res.json();
      setActiveWorkflowId(data.workflow_id);
      setState("success");
    } catch (err) {
      console.error("Failed to start workflow", err);
      setState("error");
    }
  };

  const fetchTimeline = useCallback(async () => {
    if (!activeWorkflowId) return;
    try {
      const res = await fetch(`${config.apiBaseUrl}/wf/${activeWorkflowId}/timeline`);
      const payload = await res.json();

      const { nodes: rawNodes, edges: rawEdges } = transformTimelineToFlow(payload);
      const positionedNodes = applyDagreLayout(rawNodes, rawEdges);

      setNodes(positionedNodes);
      setEdges(rawEdges);
    } catch (err) {
      console.error("Failed to fetch timeline", err);
    }
  }, [activeWorkflowId, setNodes, setEdges]);

  const fetchReceipts = useCallback(async () => {
    if (!activeWorkflowId) return;
    try {
      const res = await fetch(`${config.apiBaseUrl}/wf/${activeWorkflowId}/receipts`);
      const data = await res.json();
      setReceipts(data);
    } catch (err) {
      console.error("Failed to fetch receipts", err);
    }
  }, [activeWorkflowId]);

  useEffect(() => {
    if (!activeWorkflowId) return;
    const interval = setInterval(() => {
      void fetchTimeline();
      void fetchReceipts();
    }, 1000);

    void fetchTimeline();
    void fetchReceipts();
    return () => clearInterval(interval);
  }, [activeWorkflowId, fetchTimeline, fetchReceipts]);

  // Cast ReactFlow to any to bypass React 19 JSX type issues
  const RF = ReactFlow as any;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100vh",
        fontFamily: "sans-serif",
        color: "#192438",
      }}
    >
      <header
        style={{
          padding: "0.5rem 1rem",
          background: "#192438",
          color: "white",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div style={{ fontWeight: 700 }}>Jejaktera DAG</div>
        <div style={{ display: "flex", gap: "0.5rem" }}>
          {TABS.map((tab) => (
            <button
              type="button"
              key={tab}
              onClick={() => setActiveTab(tab)}
              style={{
                background: activeTab === tab ? "#d14424" : "transparent",
                color: "white",
                border: 0,
                padding: "0.35rem 0.75rem",
                borderRadius: "4px",
                cursor: "pointer",
                fontSize: "0.85rem",
              }}
            >
              {tab}
            </button>
          ))}
        </div>
        <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
          <span style={{ fontSize: "0.7rem", opacity: 0.7 }}>
            {activeWorkflowId ? `wf: ${activeWorkflowId.slice(0, 8)}` : state}
          </span>
          <button
            type="button"
            onClick={startWorkflow}
            style={{
              background: "#28558e",
              color: "white",
              border: 0,
              padding: "0.4rem 0.8rem",
              borderRadius: "4px",
              cursor: "pointer",
              fontSize: "0.85rem",
            }}
          >
            Run Ingest
          </button>
        </div>
      </header>

      <main
        style={{
          flex: 1,
          display: "grid",
          gridTemplateRows: "1.5fr 1fr",
          gridTemplateColumns: "1fr 1fr",
          overflow: "hidden",
        }}
      >
        {/* Timeline DAG Pane */}
        <section
          style={{
            gridColumn: "1 / span 2",
            borderBottom: "1px solid #ddd",
            position: "relative",
            background: "#f8fafc",
          }}
        >
          <RF
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onNodeClick={(_: any, node: Node) => setSelectedNode(node.data)}
            fitView
          >
            <Background />
            <Controls />
            <MiniMap />
          </RF>
          {selectedNode && (
            <div
              style={{
                position: "absolute",
                top: 10,
                right: 10,
                background: "white",
                border: "1px solid #ddd",
                padding: "1rem",
                borderRadius: "8px",
                zIndex: 10,
                width: 250,
                fontSize: "0.8rem",
                boxShadow: "0 4px 6px rgba(0,0,0,0.1)",
              }}
            >
              <div
                style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.5rem" }}
              >
                <strong>Inspector</strong>
                <button
                  type="button"
                  onClick={() => setSelectedNode(null)}
                  style={{ border: 0, background: "none", cursor: "pointer", fontSize: "1.2rem" }}
                >
                  ×
                </button>
              </div>
              <div
                style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: "0.25rem 0.5rem" }}
              >
                <strong>Name:</strong> <span>{selectedNode.label}</span>
                <strong>Status:</strong> <span>{selectedNode.status}</span>
              </div>
              {selectedNode.output && (
                <div style={{ marginTop: "0.5rem" }}>
                  <strong>Output:</strong>
                  <pre
                    style={{
                      overflow: "auto",
                      maxHeight: 100,
                      background: "#f1f5f9",
                      padding: "0.25rem",
                      borderRadius: "4px",
                      fontSize: "0.7rem",
                      margin: "0.25rem 0",
                    }}
                  >
                    {JSON.stringify(selectedNode.output, null, 2)}
                  </pre>
                </div>
              )}
              {selectedNode.error && (
                <div style={{ color: "#d14424", marginTop: "0.5rem" }}>
                  <strong>Error:</strong> {selectedNode.error}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Artifacts Pane */}
        <section style={{ borderRight: "1px solid #ddd", padding: "0.75rem", overflow: "auto" }}>
          <h4
            style={{
              margin: "0 0 0.5rem",
              textTransform: "uppercase",
              fontSize: "0.75rem",
              letterSpacing: "0.05em",
              color: "#64748b",
            }}
          >
            Artifacts
          </h4>
          {artifacts.length === 0 ? (
            <p style={{ color: "#94a3b8", fontSize: "0.8rem" }}>No artifacts found.</p>
          ) : (
            <div>{/* Render artifacts */}</div>
          )}
        </section>

        {/* Receipts Pane */}
        <section style={{ padding: "0.75rem", overflow: "auto" }}>
          <h4
            style={{
              margin: "0 0 0.5rem",
              textTransform: "uppercase",
              fontSize: "0.75rem",
              letterSpacing: "0.05em",
              color: "#64748b",
            }}
          >
            Receipts
          </h4>
          {!receipts ? (
            <p style={{ color: "#94a3b8", fontSize: "0.8rem" }}>No receipts found.</p>
          ) : (
            <pre
              style={{
                fontSize: "0.7rem",
                background: "#f8fafc",
                padding: "0.5rem",
                borderRadius: "4px",
              }}
            >
              {JSON.stringify(receipts, null, 2)}
            </pre>
          )}
        </section>
      </main>
    </div>
  );
};

export default App;
