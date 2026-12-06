"use client";

import { useState } from "react";
import {
  Layers,
  List,
  Database,
  GitBranch,
  Network,
  Hash,
  Binary,
  Gauge,
  Scale,
  HardDrive,
  Workflow,
  Mail,
  Zap
} from "lucide-react";
import ArrayAnimation from "@/components/animations/ArrayAnimation";
import StackAnimation from "@/components/animations/StackAnimation";
import QueueAnimation from "@/components/animations/QueueAnimation";
import LinkedListAnimation from "@/components/animations/LinkedListAnimation";
import BinaryTreeAnimation from "@/components/animations/BinaryTreeAnimation";
import GraphAnimation from "@/components/animations/GraphAnimation";
import HashMapAnimation from "@/components/animations/HashMapAnimation";
import RateLimiterAnimation from "@/components/animations/RateLimiterAnimation";
import LoadBalancerAnimation from "@/components/animations/LoadBalancerAnimation";
import CacheAnimation from "@/components/animations/CacheAnimation";
import ProducerConsumerAnimation from "@/components/animations/ProducerConsumerAnimation";
import MessageQueueAnimation from "@/components/animations/MessageQueueAnimation";

type AnimationType =
  | "array"
  | "stack"
  | "queue"
  | "linkedlist"
  | "binarytree"
  | "graph"
  | "hashmap"
  | "ratelimiter"
  | "loadbalancer"
  | "cache"
  | "producerconsumer"
  | "messagequeue";

interface AnimationOption {
  id: AnimationType;
  name: string;
  description: string;
  icon: React.ReactNode;
  color: string;
  category: "data-structure" | "system-design" | "concurrency";
}

const animations: AnimationOption[] = [
  // Data Structures
  {
    id: "array",
    name: "Array",
    description: "Sequential collection with index-based access",
    icon: <Layers className="w-5 h-5" />,
    color: "indigo",
    category: "data-structure"
  },
  {
    id: "stack",
    name: "Stack",
    description: "LIFO (Last In First Out) data structure",
    icon: <Database className="w-5 h-5" />,
    color: "purple",
    category: "data-structure"
  },
  {
    id: "queue",
    name: "Queue",
    description: "FIFO (First In First Out) data structure",
    icon: <List className="w-5 h-5" />,
    color: "blue",
    category: "data-structure"
  },
  {
    id: "linkedlist",
    name: "Linked List",
    description: "Sequential structure with node pointers",
    icon: <GitBranch className="w-5 h-5 rotate-90" />,
    color: "cyan",
    category: "data-structure"
  },
  {
    id: "binarytree",
    name: "Binary Tree",
    description: "Hierarchical structure with parent-child relationships",
    icon: <Binary className="w-5 h-5" />,
    color: "green",
    category: "data-structure"
  },
  {
    id: "graph",
    name: "Graph",
    description: "Network of nodes connected by edges",
    icon: <Network className="w-5 h-5" />,
    color: "orange",
    category: "data-structure"
  },
  {
    id: "hashmap",
    name: "HashMap",
    description: "Key-value pairs with O(1) average lookup",
    icon: <Hash className="w-5 h-5" />,
    color: "pink",
    category: "data-structure"
  },
  // System Design
  {
    id: "ratelimiter",
    name: "Rate Limiter",
    description: "Token bucket algorithm for API rate limiting",
    icon: <Gauge className="w-5 h-5" />,
    color: "red",
    category: "system-design"
  },
  {
    id: "loadbalancer",
    name: "Load Balancer",
    description: "Distribute requests across multiple servers",
    icon: <Scale className="w-5 h-5" />,
    color: "emerald",
    category: "system-design"
  },
  {
    id: "cache",
    name: "LRU Cache",
    description: "Least Recently Used caching strategy",
    icon: <HardDrive className="w-5 h-5" />,
    color: "violet",
    category: "system-design"
  },
  // Concurrency
  {
    id: "producerconsumer",
    name: "Producer-Consumer",
    description: "Multi-threaded producer-consumer pattern",
    icon: <Workflow className="w-5 h-5" />,
    color: "amber",
    category: "concurrency"
  },
  {
    id: "messagequeue",
    name: "Message Queue",
    description: "Asynchronous message passing between services",
    icon: <Mail className="w-5 h-5" />,
    color: "teal",
    category: "concurrency"
  }
];

export default function AnimationsPage() {
  const [selected, setSelected] = useState<AnimationType>("array");
  const [category, setCategory] = useState<"all" | "data-structure" | "system-design" | "concurrency">("all");

  const renderAnimation = () => {
    switch (selected) {
      case "array":
        return <ArrayAnimation />;
      case "stack":
        return <StackAnimation />;
      case "queue":
        return <QueueAnimation />;
      case "linkedlist":
        return <LinkedListAnimation />;
      case "binarytree":
        return <BinaryTreeAnimation />;
      case "graph":
        return <GraphAnimation />;
      case "hashmap":
        return <HashMapAnimation />;
      case "ratelimiter":
        return <RateLimiterAnimation />;
      case "loadbalancer":
        return <LoadBalancerAnimation />;
      case "cache":
        return <CacheAnimation />;
      case "producerconsumer":
        return <ProducerConsumerAnimation />;
      case "messagequeue":
        return <MessageQueueAnimation />;
      default:
        return <ArrayAnimation />;
    }
  };

  const filteredAnimations = category === "all"
    ? animations
    : animations.filter(a => a.category === category);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0a0b0d]">
      {/* Hero Section */}
      <section className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50">
        <div className="max-w-7xl mx-auto px-4 py-12">
          <div className="text-center space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-100 dark:border-indigo-500/20 text-indigo-600 dark:text-indigo-400 text-xs font-bold uppercase tracking-wider">
              <Layers className="w-3.5 h-3.5" />
              <span>Interactive Learning</span>
            </div>

            <h1 className="text-5xl font-black tracking-tight text-slate-900 dark:text-white">
              Algorithm & System <span className="text-indigo-500">Visualizations</span>
            </h1>

            <p className="text-lg text-slate-600 dark:text-slate-400 max-w-2xl mx-auto">
              Watch algorithms, data structures, and distributed systems come to life through interactive step-by-step animations.
            </p>
          </div>
        </div>
      </section>

      {/* Category Filter */}
      <section className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/30">
        <div className="max-w-7xl mx-auto px-4 py-6">
          <div className="flex items-center gap-3 justify-center">
            {[
              { id: "all", label: "All", icon: <Zap className="w-4 h-4" /> },
              { id: "data-structure", label: "Data Structures", icon: <Layers className="w-4 h-4" /> },
              { id: "system-design", label: "System Design", icon: <Network className="w-4 h-4" /> },
              { id: "concurrency", label: "Concurrency", icon: <Workflow className="w-4 h-4" /> }
            ].map((cat) => (
              <button
                key={cat.id}
                onClick={() => setCategory(cat.id as any)}
                className={`
                  px-4 py-2 rounded-lg font-semibold text-sm transition-all duration-200 flex items-center gap-2
                  ${category === cat.id
                    ? 'bg-indigo-500 text-white shadow-lg scale-105'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }
                `}
              >
                {cat.icon}
                {cat.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Animation Selector */}
      <section className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0a0b0d]">
        <div className="max-w-7xl mx-auto px-4 py-8">
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
            {filteredAnimations.map((ds) => {
              const isSelected = selected === ds.id;
              const getColorClasses = () => {
                if (!isSelected) return {
                  border: 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700',
                  iconBg: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400',
                  text: 'text-slate-700 dark:text-slate-300'
                };

                const colorMap: Record<string, any> = {
                  indigo: {
                    border: 'border-indigo-500 bg-indigo-50 dark:bg-indigo-500/10',
                    iconBg: 'bg-indigo-100 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400',
                    text: 'text-indigo-600 dark:text-indigo-400'
                  },
                  purple: {
                    border: 'border-purple-500 bg-purple-50 dark:bg-purple-500/10',
                    iconBg: 'bg-purple-100 dark:bg-purple-500/20 text-purple-600 dark:text-purple-400',
                    text: 'text-purple-600 dark:text-purple-400'
                  },
                  blue: {
                    border: 'border-blue-500 bg-blue-50 dark:bg-blue-500/10',
                    iconBg: 'bg-blue-100 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400',
                    text: 'text-blue-600 dark:text-blue-400'
                  },
                  cyan: {
                    border: 'border-cyan-500 bg-cyan-50 dark:bg-cyan-500/10',
                    iconBg: 'bg-cyan-100 dark:bg-cyan-500/20 text-cyan-600 dark:text-cyan-400',
                    text: 'text-cyan-600 dark:text-cyan-400'
                  },
                  green: {
                    border: 'border-green-500 bg-green-50 dark:bg-green-500/10',
                    iconBg: 'bg-green-100 dark:bg-green-500/20 text-green-600 dark:text-green-400',
                    text: 'text-green-600 dark:text-green-400'
                  },
                  orange: {
                    border: 'border-orange-500 bg-orange-50 dark:bg-orange-500/10',
                    iconBg: 'bg-orange-100 dark:bg-orange-500/20 text-orange-600 dark:text-orange-400',
                    text: 'text-orange-600 dark:text-orange-400'
                  },
                  pink: {
                    border: 'border-pink-500 bg-pink-50 dark:bg-pink-500/10',
                    iconBg: 'bg-pink-100 dark:bg-pink-500/20 text-pink-600 dark:text-pink-400',
                    text: 'text-pink-600 dark:text-pink-400'
                  },
                  red: {
                    border: 'border-red-500 bg-red-50 dark:bg-red-500/10',
                    iconBg: 'bg-red-100 dark:bg-red-500/20 text-red-600 dark:text-red-400',
                    text: 'text-red-600 dark:text-red-400'
                  },
                  emerald: {
                    border: 'border-emerald-500 bg-emerald-50 dark:bg-emerald-500/10',
                    iconBg: 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400',
                    text: 'text-emerald-600 dark:text-emerald-400'
                  },
                  violet: {
                    border: 'border-violet-500 bg-violet-50 dark:bg-violet-500/10',
                    iconBg: 'bg-violet-100 dark:bg-violet-500/20 text-violet-600 dark:text-violet-400',
                    text: 'text-violet-600 dark:text-violet-400'
                  },
                  amber: {
                    border: 'border-amber-500 bg-amber-50 dark:bg-amber-500/10',
                    iconBg: 'bg-amber-100 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400',
                    text: 'text-amber-600 dark:text-amber-400'
                  },
                  teal: {
                    border: 'border-teal-500 bg-teal-50 dark:bg-teal-500/10',
                    iconBg: 'bg-teal-100 dark:bg-teal-500/20 text-teal-600 dark:text-teal-400',
                    text: 'text-teal-600 dark:text-teal-400'
                  }
                };

                return colorMap[ds.color] || colorMap.indigo;
              };

              const colors = getColorClasses();

              return (
                <button
                  key={ds.id}
                  onClick={() => setSelected(ds.id)}
                  className={`group relative p-4 rounded-xl border-2 transition-all duration-200 ${colors.border}`}
                >
                  <div className="flex flex-col items-center gap-2 text-center">
                    <div className={`p-2 rounded-lg transition-colors ${colors.iconBg}`}>
                      {ds.icon}
                    </div>
                    <span className={`text-sm font-bold transition-colors ${colors.text}`}>
                      {ds.name}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Animation Display */}
      <section className="py-12">
        <div className="max-w-7xl mx-auto px-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            {/* Description Header */}
            <div className="px-8 py-6 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
              <div className="flex items-start gap-4">
                {(() => {
                  const currentDS = animations.find(ds => ds.id === selected);
                  const gradientMap: Record<string, string> = {
                    indigo: 'bg-gradient-to-br from-indigo-400 to-indigo-600',
                    purple: 'bg-gradient-to-br from-purple-400 to-purple-600',
                    blue: 'bg-gradient-to-br from-blue-400 to-blue-600',
                    cyan: 'bg-gradient-to-br from-cyan-400 to-cyan-600',
                    green: 'bg-gradient-to-br from-green-400 to-green-600',
                    orange: 'bg-gradient-to-br from-orange-400 to-orange-600',
                    pink: 'bg-gradient-to-br from-pink-400 to-pink-600',
                    red: 'bg-gradient-to-br from-red-400 to-red-600',
                    emerald: 'bg-gradient-to-br from-emerald-400 to-emerald-600',
                    violet: 'bg-gradient-to-br from-violet-400 to-violet-600',
                    amber: 'bg-gradient-to-br from-amber-400 to-amber-600',
                    teal: 'bg-gradient-to-br from-teal-400 to-teal-600'
                  };

                  return (
                    <>
                      <div className={`p-3 rounded-xl text-white ${gradientMap[currentDS?.color || 'indigo']}`}>
                        {currentDS?.icon}
                      </div>
                      <div className="flex-1">
                        <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">
                          {currentDS?.name}
                        </h2>
                        <p className="text-slate-600 dark:text-slate-400">
                          {currentDS?.description}
                        </p>
                      </div>
                    </>
                  );
                })()}
              </div>
            </div>

            {/* Animation Content */}
            <div className="p-8">
              {renderAnimation()}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
