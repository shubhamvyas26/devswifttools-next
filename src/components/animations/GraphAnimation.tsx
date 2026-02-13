"use client";

import { useState, useEffect } from "react";
import { Play, Pause, RotateCcw } from "lucide-react";

interface GraphNode {
  id: number;
  x: number;
  y: number;
}

interface Edge {
  from: number;
  to: number;
}

interface Step {
  nodes: GraphNode[];
  edges: Edge[];
  description: string;
  highlightNode?: number;
  highlightEdge?: Edge;
}

export default function GraphAnimation() {
  const [steps, setSteps] = useState<Step[]>([]);
  const [currentStep, setCurrentStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    const generatedSteps: Step[] = [];

    const nodes: GraphNode[] = [
      { id: 0, x: 200, y: 50 },
      { id: 1, x: 100, y: 150 },
      { id: 2, x: 300, y: 150 },
      { id: 3, x: 150, y: 250 },
      { id: 4, x: 250, y: 250 }
    ];

    const edges: Edge[] = [];

    generatedSteps.push({
      nodes: [...nodes],
      edges: [],
      description: "Graph with 5 nodes, no edges"
    });

    // Add edges one by one
    const edgesToAdd: Edge[] = [
      { from: 0, to: 1 },
      { from: 0, to: 2 },
      { from: 1, to: 3 },
      { from: 2, to: 4 },
      { from: 3, to: 4 }
    ];

    edgesToAdd.forEach(edge => {
      edges.push(edge);
      generatedSteps.push({
        nodes: [...nodes],
        edges: [...edges],
        description: `Add edge from node ${edge.from} to node ${edge.to}`,
        highlightEdge: edge
      });
    });

    // BFS traversal
    const visited = [0];
    generatedSteps.push({
      nodes: [...nodes],
      edges: [...edges],
      description: "Start BFS from node 0",
      highlightNode: 0
    });

    const queue = [0];
    while (queue.length > 0) {
      const current = queue.shift()!;
      edges.forEach(edge => {
        if (edge.from === current && !visited.includes(edge.to)) {
          visited.push(edge.to);
          queue.push(edge.to);
          generatedSteps.push({
            nodes: [...nodes],
            edges: [...edges],
            description: `Visit node ${edge.to} from node ${current}`,
            highlightNode: edge.to,
            highlightEdge: edge
          });
        }
      });
    }

    setSteps(generatedSteps);
  }, []);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isPlaying && currentStep < steps.length - 1) {
      interval = setInterval(() => {
        setCurrentStep(prev => prev + 1);
      }, 1200);
    } else if (currentStep >= steps.length - 1) {
      setIsPlaying(false);
    }
    return () => clearInterval(interval);
  }, [isPlaying, currentStep, steps.length]);

  const handlePlayPause = () => {
    if (currentStep >= steps.length - 1) {
      setCurrentStep(0);
    }
    setIsPlaying(!isPlaying);
  };

  const handleReset = () => {
    setCurrentStep(0);
    setIsPlaying(false);
  };

  if (steps.length === 0) return <div>Loading...</div>;

  const current = steps[currentStep];

  return (
    <div className="space-y-8">
      {/* Code Snippet */}
      <div className="bg-slate-900 dark:bg-slate-950 rounded-xl p-6 border border-slate-700">
        <div className="text-xs text-slate-400 mb-2 font-mono">JavaScript</div>
        <pre className="text-sm text-slate-200 font-mono overflow-x-auto">
{`class Graph {
  constructor() {
    this.adjacencyList = new Map();
  }

  addVertex(vertex) {
    if (!this.adjacencyList.has(vertex)) {
      this.adjacencyList.set(vertex, []);
    }
  }

  addEdge(v1, v2) {
    this.adjacencyList.get(v1).push(v2);
    this.adjacencyList.get(v2).push(v1); // For undirected graph
  }

  bfs(start) {
    const visited = new Set();
    const queue = [start];
    visited.add(start);

    while (queue.length > 0) {
      const vertex = queue.shift();
      console.log(vertex);

      for (const neighbor of this.adjacencyList.get(vertex)) {
        if (!visited.has(neighbor)) {
          visited.add(neighbor);
          queue.push(neighbor);
        }
      }
    }
  }
}`}</pre>
      </div>

      {/* Visualization */}
      <div className="space-y-6">
        <div className="relative h-80 bg-slate-50 dark:bg-slate-900/30 rounded-xl border border-slate-200 dark:border-slate-800">
          <svg className="w-full h-full">
            {/* Draw edges */}
            {current.edges.map((edge, index) => {
              const fromNode = current.nodes.find(n => n.id === edge.from);
              const toNode = current.nodes.find(n => n.id === edge.to);
              if (!fromNode || !toNode) return null;

              const isHighlighted =
                current.highlightEdge &&
                current.highlightEdge.from === edge.from &&
                current.highlightEdge.to === edge.to;

              return (
                <line
                  key={`edge-${index}`}
                  x1={fromNode.x}
                  y1={fromNode.y}
                  x2={toNode.x}
                  y2={toNode.y}
                  stroke={isHighlighted ? "rgb(249 115 22)" : "rgb(148 163 184)"}
                  strokeWidth={isHighlighted ? "4" : "2"}
                  className="transition-all duration-300"
                />
              );
            })}

            {/* Draw nodes */}
            {current.nodes.map((node) => {
              const isHighlighted = current.highlightNode === node.id;

              return (
                <g key={`node-${node.id}`}>
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r="25"
                    className={`transition-all duration-300 ${
                      isHighlighted
                        ? 'fill-orange-500'
                        : 'fill-orange-100 dark:fill-orange-900/40'
                    }`}
                    stroke="rgb(249 115 22)"
                    strokeWidth="3"
                  />
                  <text
                    x={node.x}
                    y={node.y}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    className={`font-bold text-base ${
                      isHighlighted
                        ? 'fill-white'
                        : 'fill-orange-700 dark:fill-orange-300'
                    }`}
                  >
                    {node.id}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Description */}
        <div className="text-center">
          <p className="text-lg font-semibold text-slate-700 dark:text-slate-300">
            {current.description}
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Step {currentStep + 1} of {steps.length} | Nodes: {current.nodes.length}, Edges: {current.edges.length}
          </p>
        </div>

        {/* Controls */}
        <div className="flex items-center justify-center gap-4">
          <button
            onClick={handleReset}
            className="px-4 py-2 bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-lg hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors flex items-center gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            Reset
          </button>
          <button
            onClick={handlePlayPause}
            className="px-6 py-2 bg-orange-500 text-white rounded-lg hover:bg-orange-600 transition-colors flex items-center gap-2 font-semibold"
          >
            {isPlaying ? (
              <>
                <Pause className="w-4 h-4" />
                Pause
              </>
            ) : (
              <>
                <Play className="w-4 h-4" />
                Play
              </>
            )}
          </button>
        </div>

        {/* Progress Bar */}
        <div className="w-full bg-slate-200 dark:bg-slate-800 rounded-full h-2">
          <div
            className="bg-orange-500 h-2 rounded-full transition-all duration-300"
            style={{ width: `${((currentStep + 1) / steps.length) * 100}%` }}
          />
        </div>
      </div>
    </div>
  );
}
