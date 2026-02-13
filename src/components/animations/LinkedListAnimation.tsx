"use client";

import { useState, useEffect } from "react";
import { Play, Pause, RotateCcw, ArrowRight } from "lucide-react";

interface Node {
  value: number;
  next: number | null;
}

interface Step {
  nodes: Node[];
  operation: string;
  description: string;
  highlight?: number;
}

export default function LinkedListAnimation() {
  const [steps, setSteps] = useState<Step[]>([]);
  const [currentStep, setCurrentStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    const generatedSteps: Step[] = [];
    const nodes: Node[] = [];

    generatedSteps.push({
      nodes: [],
      operation: "init",
      description: "Initialize empty linked list"
    });

    // Insert at beginning
    nodes.unshift({ value: 10, next: null });
    generatedSteps.push({
      nodes: [...nodes],
      operation: "insertFront",
      description: "Insert 10 at the beginning",
      highlight: 0
    });

    nodes.unshift({ value: 20, next: 0 });
    nodes[1].next = null;
    generatedSteps.push({
      nodes: [...nodes],
      operation: "insertFront",
      description: "Insert 20 at the beginning",
      highlight: 0
    });

    // Insert at end
    nodes.push({ value: 30, next: null });
    nodes[nodes.length - 2].next = nodes.length - 1;
    generatedSteps.push({
      nodes: [...nodes],
      operation: "insertEnd",
      description: "Insert 30 at the end",
      highlight: nodes.length - 1
    });

    // Traverse
    for (let i = 0; i < nodes.length; i++) {
      generatedSteps.push({
        nodes: [...nodes],
        operation: "traverse",
        description: `Traversing node with value ${nodes[i].value}`,
        highlight: i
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
        <div className="text-xs text-slate-400 mb-2 font-mono">Java</div>
        <pre className="text-sm text-slate-200 font-mono overflow-x-auto">
{`class Node {
    int data;
    Node next;

    Node(int data) {
        this.data = data;
        this.next = null;
    }
}

class LinkedList {
    Node head;

    void insertAtFront(int data) {
        Node newNode = new Node(data);
        newNode.next = head;
        head = newNode;
    }

    void insertAtEnd(int data) {
        Node newNode = new Node(data);
        if (head == null) {
            head = newNode;
            return;
        }
        Node current = head;
        while (current.next != null) {
            current = current.next;
        }
        current.next = newNode;
    }
}`}</pre>
      </div>

      {/* Visualization */}
      <div className="space-y-6">
        <div className="flex flex-col items-center gap-6">
          {/* Head Label */}
          {current.nodes.length > 0 && (
            <div className="self-start ml-8">
              <div className="text-xs font-bold text-cyan-500">HEAD ↓</div>
            </div>
          )}

          {/* Linked List */}
          <div className="flex items-center gap-4 overflow-x-auto pb-4">
            {current.nodes.length === 0 ? (
              <div className="w-96 h-24 border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-lg flex items-center justify-center text-slate-400 dark:text-slate-500">
                Empty Linked List
              </div>
            ) : (
              current.nodes.map((node, index) => (
                <div key={index} className="flex items-center gap-2">
                  <div
                    className={`
                      relative flex items-center
                      border-2 border-cyan-500 rounded-lg overflow-hidden
                      transition-all duration-300
                      ${index === current.highlight
                        ? 'scale-110 shadow-lg'
                        : ''
                      }
                    `}
                  >
                    {/* Value Box */}
                    <div
                      className={`
                        w-16 h-16 flex items-center justify-center
                        font-bold text-lg
                        ${index === current.highlight
                          ? 'bg-cyan-500 text-white'
                          : 'bg-cyan-50 dark:bg-cyan-900/20 text-cyan-700 dark:text-cyan-300'
                        }
                      `}
                    >
                      {node.value}
                    </div>

                    {/* Next Pointer Box */}
                    <div
                      className={`
                        w-12 h-16 flex items-center justify-center
                        border-l-2 border-cyan-500
                        ${index === current.highlight
                          ? 'bg-cyan-600 text-white'
                          : 'bg-cyan-100 dark:bg-cyan-900/30 text-cyan-600 dark:text-cyan-400'
                        }
                      `}
                    >
                      {node.next !== null ? '→' : '∅'}
                    </div>
                  </div>

                  {/* Arrow between nodes */}
                  {node.next !== null && index < current.nodes.length - 1 && (
                    <ArrowRight className="w-6 h-6 text-cyan-500" />
                  )}
                </div>
              ))
            )}
          </div>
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
            className="px-6 py-2 bg-cyan-500 text-white rounded-lg hover:bg-cyan-600 transition-colors flex items-center gap-2 font-semibold"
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
            className="bg-cyan-500 h-2 rounded-full transition-all duration-300"
            style={{ width: `${((currentStep + 1) / steps.length) * 100}%` }}
          />
        </div>
      </div>
    </div>
  );
}
