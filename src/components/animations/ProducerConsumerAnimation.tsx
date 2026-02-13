"use client";

import { useState, useEffect } from "react";
import { Play, Pause, RotateCcw, ArrowDown, ArrowUp } from "lucide-react";

interface Item {
  id: number;
  producedBy: number;
}

interface Step {
  buffer: Item[];
  bufferSize: number;
  operation: string;
  actor: "producer" | "consumer" | null;
  actorId?: number;
  description: string;
}

export default function ProducerConsumerAnimation() {
  const [steps, setSteps] = useState<Step[]>([]);
  const [currentStep, setCurrentStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const BUFFER_SIZE = 5;

  useEffect(() => {
    const generatedSteps: Step[] = [];
    const buffer: Item[] = [];
    let itemId = 1;

    generatedSteps.push({
      buffer: [],
      bufferSize: BUFFER_SIZE,
      operation: "init",
      actor: null,
      description: `Initialize buffer with capacity ${BUFFER_SIZE}`
    });

    // Simulate producer-consumer pattern
    const actions = [
      { type: "produce", producerId: 1 },
      { type: "produce", producerId: 2 },
      { type: "consume", consumerId: 1 },
      { type: "produce", producerId: 1 },
      { type: "produce", producerId: 2 },
      { type: "produce", producerId: 1 },
      { type: "consume", consumerId: 2 },
      { type: "consume", consumerId: 1 },
      { type: "produce", producerId: 2 },
      { type: "produce", producerId: 1 },
      { type: "produce", producerId: 2 },
      { type: "consume", consumerId: 2 }
    ];

    actions.forEach(action => {
      if (action.type === "produce") {
        if (buffer.length < BUFFER_SIZE) {
          buffer.push({ id: itemId++, producedBy: action.producerId! });
          generatedSteps.push({
            buffer: JSON.parse(JSON.stringify(buffer)),
            bufferSize: BUFFER_SIZE,
            operation: "produce",
            actor: "producer",
            actorId: action.producerId,
            description: `Producer ${action.producerId} added item #${itemId - 1}`
          });
        } else {
          generatedSteps.push({
            buffer: JSON.parse(JSON.stringify(buffer)),
            bufferSize: BUFFER_SIZE,
            operation: "produce_blocked",
            actor: "producer",
            actorId: action.producerId,
            description: `Producer ${action.producerId} BLOCKED - buffer full`
          });
        }
      } else {
        if (buffer.length > 0) {
          const item = buffer.shift()!;
          generatedSteps.push({
            buffer: JSON.parse(JSON.stringify(buffer)),
            bufferSize: BUFFER_SIZE,
            operation: "consume",
            actor: "consumer",
            actorId: action.consumerId,
            description: `Consumer ${action.consumerId} removed item #${item.id}`
          });
        } else {
          generatedSteps.push({
            buffer: JSON.parse(JSON.stringify(buffer)),
            bufferSize: BUFFER_SIZE,
            operation: "consume_blocked",
            actor: "consumer",
            actorId: action.consumerId,
            description: `Consumer ${action.consumerId} BLOCKED - buffer empty`
          });
        }
      }
    });

    setSteps(generatedSteps);
  }, []);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isPlaying && currentStep < steps.length - 1) {
      interval = setInterval(() => {
        setCurrentStep(prev => prev + 1);
      }, 1000);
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
        <div className="text-xs text-slate-400 mb-2 font-mono">Go</div>
        <pre className="text-sm text-slate-200 font-mono overflow-x-auto">
{`func producer(id int, buffer chan int, wg *sync.WaitGroup) {
    defer wg.Done()
    for i := 0; i < 5; i++ {
        item := id*100 + i
        buffer <- item  // Blocks if buffer is full
        fmt.Printf("Producer %d produced: %d\\n", id, item)
        time.Sleep(time.Millisecond * 100)
    }
}

func consumer(id int, buffer chan int, wg *sync.WaitGroup) {
    defer wg.Done()
    for i := 0; i < 5; i++ {
        item := <-buffer  // Blocks if buffer is empty
        fmt.Printf("Consumer %d consumed: %d\\n", id, item)
        time.Sleep(time.Millisecond * 150)
    }
}

// Usage
buffer := make(chan int, 5) // Buffered channel
var wg sync.WaitGroup

wg.Add(4)
go producer(1, buffer, &wg)
go producer(2, buffer, &wg)
go consumer(1, buffer, &wg)
go consumer(2, buffer, &wg)
wg.Wait()`}</pre>
      </div>

      {/* Visualization */}
      <div className="space-y-6">
        {/* Producers */}
        <div className="flex justify-center gap-4">
          <div className={`
            p-4 rounded-lg border-2 transition-all duration-300
            ${current.actor === "producer" && current.actorId === 1
              ? 'border-amber-500 bg-amber-50 dark:bg-amber-900/20 scale-110 shadow-lg'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
            }
          `}>
            <div className="text-center">
              <ArrowDown className="w-8 h-8 text-amber-600 dark:text-amber-400 mx-auto mb-2" />
              <div className="font-bold text-sm text-slate-700 dark:text-slate-300">Producer 1</div>
            </div>
          </div>
          <div className={`
            p-4 rounded-lg border-2 transition-all duration-300
            ${current.actor === "producer" && current.actorId === 2
              ? 'border-amber-500 bg-amber-50 dark:bg-amber-900/20 scale-110 shadow-lg'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
            }
          `}>
            <div className="text-center">
              <ArrowDown className="w-8 h-8 text-amber-600 dark:text-amber-400 mx-auto mb-2" />
              <div className="font-bold text-sm text-slate-700 dark:text-slate-300">Producer 2</div>
            </div>
          </div>
        </div>

        {/* Buffer */}
        <div className="flex flex-col items-center gap-3">
          <div className="text-sm font-bold text-slate-600 dark:text-slate-400">Shared Buffer</div>
          <div className="flex gap-2">
            {Array.from({ length: current.bufferSize }).map((_, index) => (
              <div
                key={index}
                className={`
                  w-16 h-16 rounded-lg border-2 flex items-center justify-center font-bold text-sm
                  ${index < current.buffer.length
                    ? 'bg-amber-500 border-amber-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-400'
                  }
                `}
              >
                {index < current.buffer.length ? `#${current.buffer[index].id}` : '—'}
              </div>
            ))}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {current.buffer.length}/{current.bufferSize} items
          </div>
        </div>

        {/* Consumers */}
        <div className="flex justify-center gap-4">
          <div className={`
            p-4 rounded-lg border-2 transition-all duration-300
            ${current.actor === "consumer" && current.actorId === 1
              ? 'border-teal-500 bg-teal-50 dark:bg-teal-900/20 scale-110 shadow-lg'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
            }
          `}>
            <div className="text-center">
              <div className="font-bold text-sm text-slate-700 dark:text-slate-300 mb-2">Consumer 1</div>
              <ArrowUp className="w-8 h-8 text-teal-600 dark:text-teal-400 mx-auto" />
            </div>
          </div>
          <div className={`
            p-4 rounded-lg border-2 transition-all duration-300
            ${current.actor === "consumer" && current.actorId === 2
              ? 'border-teal-500 bg-teal-50 dark:bg-teal-900/20 scale-110 shadow-lg'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
            }
          `}>
            <div className="text-center">
              <div className="font-bold text-sm text-slate-700 dark:text-slate-300 mb-2">Consumer 2</div>
              <ArrowUp className="w-8 h-8 text-teal-600 dark:text-teal-400 mx-auto" />
            </div>
          </div>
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
            className="px-6 py-2 bg-amber-500 text-white rounded-lg hover:bg-amber-600 transition-colors flex items-center gap-2 font-semibold"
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
            className="bg-amber-500 h-2 rounded-full transition-all duration-300"
            style={{ width: `${((currentStep + 1) / steps.length) * 100}%` }}
          />
        </div>
      </div>
    </div>
  );
}
