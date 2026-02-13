"use client";

import { useState, useEffect } from "react";
import { Play, Pause, RotateCcw, Server } from "lucide-react";

interface ServerState {
  id: number;
  requests: number;
  processing: boolean;
}

interface Step {
  servers: ServerState[];
  currentServer: number;
  description: string;
}

export default function LoadBalancerAnimation() {
  const [steps, setSteps] = useState<Step[]>([]);
  const [currentStep, setCurrentStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    const generatedSteps: Step[] = [];
    const servers: ServerState[] = [
      { id: 1, requests: 0, processing: false },
      { id: 2, requests: 0, processing: false },
      { id: 3, requests: 0, processing: false }
    ];

    let currentServerIndex = 0;

    generatedSteps.push({
      servers: JSON.parse(JSON.stringify(servers)),
      currentServer: -1,
      description: "Load balancer ready with 3 servers"
    });

    // Simulate 10 incoming requests using Round Robin
    for (let i = 1; i <= 10; i++) {
      servers[currentServerIndex].processing = true;
      generatedSteps.push({
        servers: JSON.parse(JSON.stringify(servers)),
        currentServer: currentServerIndex,
        description: `Request #${i} → Server ${servers[currentServerIndex].id} (Round Robin)`
      });

      servers[currentServerIndex].requests++;
      servers[currentServerIndex].processing = false;
      generatedSteps.push({
        servers: JSON.parse(JSON.stringify(servers)),
        currentServer: -1,
        description: `Server ${servers[currentServerIndex].id} processed request`
      });

      currentServerIndex = (currentServerIndex + 1) % servers.length;
    }

    setSteps(generatedSteps);
  }, []);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isPlaying && currentStep < steps.length - 1) {
      interval = setInterval(() => {
        setCurrentStep(prev => prev + 1);
      }, 800);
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
{`class RoundRobinLoadBalancer {
  constructor(servers) {
    this.servers = servers;
    this.currentIndex = 0;
  }

  getNextServer() {
    const server = this.servers[this.currentIndex];
    this.currentIndex = (this.currentIndex + 1) % this.servers.length;
    return server;
  }

  handleRequest(request) {
    const server = this.getNextServer();
    return server.process(request);
  }
}

// Usage
const lb = new RoundRobinLoadBalancer([
  new Server('server-1'),
  new Server('server-2'),
  new Server('server-3')
]);

// Distribute requests evenly
lb.handleRequest(request1); // → server-1
lb.handleRequest(request2); // → server-2
lb.handleRequest(request3); // → server-3
lb.handleRequest(request4); // → server-1 (round robin)`}</pre>
      </div>

      {/* Visualization */}
      <div className="space-y-6">
        {/* Load Balancer Icon */}
        <div className="flex justify-center">
          <div className="p-4 bg-emerald-100 dark:bg-emerald-900/30 rounded-lg border-2 border-emerald-500">
            <Server className="w-8 h-8 text-emerald-600 dark:text-emerald-400" />
          </div>
        </div>

        {/* Servers */}
        <div className="grid grid-cols-3 gap-4">
          {current.servers.map((server, index) => (
            <div
              key={server.id}
              className={`
                p-6 rounded-xl border-2 transition-all duration-300
                ${index === current.currentServer
                  ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-900/20 scale-110 shadow-xl'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                }
              `}
            >
              <div className="flex flex-col items-center gap-3">
                <Server className={`
                  w-12 h-12 transition-colors
                  ${index === current.currentServer
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-400 dark:text-slate-500'
                  }
                `} />

                <div className="text-center">
                  <div className="font-bold text-slate-700 dark:text-slate-300">
                    Server {server.id}
                  </div>
                  <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
                    {server.requests}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    requests
                  </div>
                </div>

                {server.processing && (
                  <div className="w-full h-2 bg-emerald-200 dark:bg-emerald-800 rounded-full overflow-hidden">
                    <div className="h-full bg-emerald-500 animate-pulse" />
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Description */}
        <div className="text-center">
          <p className="text-lg font-semibold text-slate-700 dark:text-slate-300">
            {current.description}
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Step {currentStep + 1} of {steps.length}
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
            className="px-6 py-2 bg-emerald-500 text-white rounded-lg hover:bg-emerald-600 transition-colors flex items-center gap-2 font-semibold"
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
            className="bg-emerald-500 h-2 rounded-full transition-all duration-300"
            style={{ width: `${((currentStep + 1) / steps.length) * 100}%` }}
          />
        </div>
      </div>
    </div>
  );
}
