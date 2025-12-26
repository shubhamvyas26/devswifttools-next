'use client';

import { useState } from 'react';
import { ToolHeader } from '@/components/tools/ToolHeader';
import { ToolActions, ToolAction } from '@/components/tools/ToolActions';
import { ArrowLeftRight, RotateCcw } from 'lucide-react';

type UnitCategory = 'length' | 'weight' | 'temperature' | 'time';

interface ConversionRate {
  [key: string]: number;
}

const conversionRates: Record<UnitCategory, ConversionRate> = {
  length: {
    meters: 1,
    kilometers: 0.001,
    centimeters: 100,
    millimeters: 1000,
    miles: 0.000621371,
    yards: 1.09361,
    feet: 3.28084,
    inches: 39.3701,
  },
  weight: {
    kilograms: 1,
    grams: 1000,
    milligrams: 1000000,
    pounds: 2.20462,
    ounces: 35.274,
    tons: 0.001,
  },
  temperature: {
    celsius: 1,
    fahrenheit: 1,
    kelvin: 1,
  },
  time: {
    seconds: 1,
    minutes: 1 / 60,
    hours: 1 / 3600,
    days: 1 / 86400,
    weeks: 1 / 604800,
  },
};

const unitLabels: Record<UnitCategory, Record<string, string>> = {
  length: {
    meters: 'Meters',
    kilometers: 'Kilometers',
    centimeters: 'Centimeters',
    millimeters: 'Millimeters',
    miles: 'Miles',
    yards: 'Yards',
    feet: 'Feet',
    inches: 'Inches',
  },
  weight: {
    kilograms: 'Kilograms',
    grams: 'Grams',
    milligrams: 'Milligrams',
    pounds: 'Pounds',
    ounces: 'Ounces',
    tons: 'Metric Tons',
  },
  temperature: {
    celsius: 'Celsius',
    fahrenheit: 'Fahrenheit',
    kelvin: 'Kelvin',
  },
  time: {
    seconds: 'Seconds',
    minutes: 'Minutes',
    hours: 'Hours',
    days: 'Days',
    weeks: 'Weeks',
  },
};

export default function UnitConverterPage() {
  const [category, setCategory] = useState<UnitCategory>('length');
  const [fromUnit, setFromUnit] = useState('meters');
  const [toUnit, setToUnit] = useState('feet');
  const [inputValue, setInputValue] = useState('');
  const [result, setResult] = useState('');

  const convertTemperature = (value: number, from: string, to: string): number => {
    if (from === to) return value;
    let celsius = value;
    if (from === 'fahrenheit') celsius = (value - 32) * (5 / 9);
    if (from === 'kelvin') celsius = value - 273.15;
    if (to === 'celsius') return celsius;
    if (to === 'fahrenheit') return celsius * (9 / 5) + 32;
    if (to === 'kelvin') return celsius + 273.15;
    return celsius;
  };

  const handleConvert = () => {
    const value = parseFloat(inputValue);
    if (isNaN(value)) {
      setResult('Invalid input');
      return;
    }
    if (category === 'temperature') {
      const converted = convertTemperature(value, fromUnit, toUnit);
      setResult(converted.toFixed(4));
    } else {
      const rates = conversionRates[category];
      const baseValue = value / rates[fromUnit];
      const converted = baseValue * rates[toUnit];
      setResult(converted.toFixed(4));
    }
  };

  const reset = () => {
    setInputValue('');
    setResult('');
  };

  const swap = () => {
    const temp = fromUnit;
    setFromUnit(toUnit);
    setToUnit(temp);
    if (result) {
      setInputValue(result);
      setResult(inputValue);
    }
  };

  const actions: ToolAction[] = [
    { label: 'Convert', onClick: handleConvert, icon: ArrowLeftRight, variant: 'primary', disabled: !inputValue },
    { label: 'Swap', onClick: swap, icon: ArrowLeftRight, variant: 'secondary' },
    { label: 'Reset', onClick: reset, icon: RotateCcw, variant: 'secondary' },
  ];

  const units = Object.keys(conversionRates[category]);

  return (
    <div className="flex flex-col h-full p-6 space-y-6">
      <ToolHeader title="Unit Converter" description="Convert between different units of measurement" />
      <div className="flex flex-col gap-2">
        <label className="text-sm font-medium text-gray-900 dark:text-gray-100">Category</label>
        <select value={category} onChange={(e) => { const newCategory = e.target.value as UnitCategory; setCategory(newCategory); const newUnits = Object.keys(conversionRates[newCategory]); setFromUnit(newUnits[0]); setToUnit(newUnits[1] || newUnits[0]); setInputValue(''); setResult(''); }} className="px-4 py-2 font-mono text-sm bg-white/70 dark:bg-[#030712]/70 backdrop-blur-xl border border-slate-200/60 dark:border-white/15 rounded-xl text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 transition-all duration-200">
          <option value="length">Length</option>
          <option value="weight">Weight</option>
          <option value="temperature">Temperature</option>
          <option value="time">Time</option>
        </select>
      </div>
      <div className="p-6 bg-white/70 dark:bg-[#030712]/70 backdrop-blur-xl border border-slate-200/60 dark:border-white/15 rounded-xl space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex flex-col gap-2">
            <label className="text-sm font-medium text-gray-900 dark:text-gray-100">From</label>
            <select value={fromUnit} onChange={(e) => setFromUnit(e.target.value)} className="px-4 py-2 font-mono text-sm bg-white dark:bg-gray-900 border border-slate-200/60 dark:border-white/15 rounded-xl text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-indigo-500">
              {units.map((unit) => (<option key={unit} value={unit}>{unitLabels[category][unit]}</option>))}
            </select>
            <input type="number" value={inputValue} onChange={(e) => setInputValue(e.target.value)} placeholder="Enter value" className="px-4 py-2 font-mono text-sm bg-white dark:bg-gray-900 border border-slate-200/60 dark:border-white/15 rounded-xl text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500" />
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-sm font-medium text-gray-900 dark:text-gray-100">To</label>
            <select value={toUnit} onChange={(e) => setToUnit(e.target.value)} className="px-4 py-2 font-mono text-sm bg-white dark:bg-gray-900 border border-slate-200/60 dark:border-white/15 rounded-xl text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-indigo-500">
              {units.map((unit) => (<option key={unit} value={unit}>{unitLabels[category][unit]}</option>))}
            </select>
            <input type="text" value={result} readOnly placeholder="Result" className="px-4 py-2 font-mono text-sm bg-white dark:bg-gray-900 border border-slate-200/60 dark:border-white/15 rounded-xl text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 cursor-default" />
          </div>
        </div>
      </div>
      <ToolActions actions={actions} />
    </div>
  );
}
