"use client";

import { useState, useEffect } from "react";
import { Play, Pause, RotateCcw } from "lucide-react";

interface TreeNode {
  value: number;
  x: number;
  y: number;
  left?: number;
  right?: number;
}

interface Step {
  nodes: TreeNode[];
  description: string;
  highlight?: number;
}

export default function BinaryTreeAnimation() {
  const [steps, setSteps] = useState<Step[]>([]);
  const [currentStep, setCurrentStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    const generatedSteps: Step[] = [];
    const nodes: TreeNode[] = [];

    // Build a simple BST: insert 50, 30, 70, 20, 40
    const values = [50, 30, 70, 20, 40];
    const positions = [
      { x: 200, y: 50 },   // 50 (root)
      { x: 100, y: 120 },  // 30
      { x: 300, y: 120 },  // 70
      { x: 50, y: 190 },   // 20
      { x: 150, y: 190 }   // 40
    ];

    generatedSteps.push({
      nodes: [],
      description: "Empty binary search tree"
    });

    // Insert root
    nodes.push({ value: values[0], x: positions[0].x, y: positions[0].y });
    generatedSteps.push({
      nodes: [...nodes],
      description: `Insert ${values[0]} as root`,
      highlight: 0
    });

    // Insert left child
    nodes.push({ value: values[1], x: positions[1].x, y: positions[1].y });
    nodes[0].left = 1;
    generatedSteps.push({
      nodes: [...nodes],
      description: `Insert ${values[1]} to the left of ${values[0]}`,
      highlight: 1
    });

    // Insert right child
    nodes.push({ value: values[2], x: positions[2].x, y: positions[2].y });
    nodes[0].right = 2;
    generatedSteps.push({
      nodes: [...nodes],
      description: `Insert ${values[2]} to the right of ${values[0]}`,
      highlight: 2
    });

    // Insert left-left
    nodes.push({ value: values[3], x: positions[3].x, y: positions[3].y });
    nodes[1].left = 3;
    generatedSteps.push({
      nodes: [...nodes],
      description: `Insert ${values[3]} to the left of ${values[1]}`,
      highlight: 3
    });

    // Insert left-right
    nodes.push({ value: values[4], x: positions[4].x, y: positions[4].y });
    nodes[1].right = 4;
    generatedSteps.push({
      nodes: [...nodes],
      description: `Insert ${values[4]} to the right of ${values[1]}`,
      highlight: 4
    });

    setSteps(generatedSteps);
  }, []);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isPlaying && currentStep < steps.length - 1) {
      interval = setInterval(() => {
        setCurrentStep(prev => prev + 1);
      }, 1500);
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
        <div className="text-xs text-slate-400 mb-2 font-mono">Python</div>
        <pre className="text-sm text-slate-200 font-mono overflow-x-auto">
{`class TreeNode:
    def __init__(self, value):
        self.value = value
        self.left = None
        self.right = None

class BST:
    def __init__(self):
        self.root = None

    def insert(self, value):
        if not self.root:
            self.root = TreeNode(value)
        else:
            self._insert_recursive(self.root, value)

    def _insert_recursive(self, node, value):
        if value < node.value:
            if node.left is None:
                node.left = TreeNode(value)
            else:
                self._insert_recursive(node.left, value)
        else:
            if node.right is None:
                node.right = TreeNode(value)
            else:
                self._insert_recursive(node.right, value)`}</pre>
      </div>

      {/* Visualization */}
      <div className="space-y-6">
        <div className="relative h-64 bg-slate-50 dark:bg-slate-900/30 rounded-xl border border-slate-200 dark:border-slate-800">
          {current.nodes.length === 0 ? (
            <div className="absolute inset-0 flex items-center justify-center text-slate-400 dark:text-slate-500">
              Empty Tree
            </div>
          ) : (
            <svg className="w-full h-full">
              {/* Draw edges */}
              {current.nodes.map((node, index) => (
                <g key={`edges-${index}`}>
                  {node.left !== undefined && current.nodes[node.left] && (
                    <line
                      x1={node.x}
                      y1={node.y}
                      x2={current.nodes[node.left].x}
                      y2={current.nodes[node.left].y}
                      stroke="rgb(34 197 94)"
                      strokeWidth="2"
                      className="opacity-50"
                    />
                  )}
                  {node.right !== undefined && current.nodes[node.right] && (
                    <line
                      x1={node.x}
                      y1={node.y}
                      x2={current.nodes[node.right].x}
                      y2={current.nodes[node.right].y}
                      stroke="rgb(34 197 94)"
                      strokeWidth="2"
                      className="opacity-50"
                    />
                  )}
                </g>
              ))}

              {/* Draw nodes */}
              {current.nodes.map((node, index) => (
                <g key={`node-${index}`}>
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r="20"
                    className={`transition-all duration-300 ${
                      index === current.highlight
                        ? 'fill-green-500'
                        : 'fill-green-100 dark:fill-green-900/40'
                    }`}
                    stroke="rgb(34 197 94)"
                    strokeWidth="2"
                  />
                  <text
                    x={node.x}
                    y={node.y}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    className={`font-bold text-sm ${
                      index === current.highlight
                        ? 'fill-white'
                        : 'fill-green-700 dark:fill-green-300'
                    }`}
                  >
                    {node.value}
                  </text>
                </g>
              ))}
            </svg>
          )}
        </div>

        {/* Description */}
        <div className="text-center">
          <p className="text-lg font-semibold text-slate-700 dark:text-slate-300">
            {current.description}
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Step {currentStep + 1} of {steps.length} | Nodes: {current.nodes.length}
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
            className="px-6 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors flex items-center gap-2 font-semibold"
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
            className="bg-green-500 h-2 rounded-full transition-all duration-300"
            style={{ width: `${((currentStep + 1) / steps.length) * 100}%` }}
          />
        </div>
      </div>
    </div>
  );
}
