import { Check } from "lucide-react";

type CheckboxProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
};

export default function Checkbox({ checked, onChange, label }: CheckboxProps) {
  return (
    <label
          key="auto-format-toggle"
          className={`
                flex items-center cursor-pointer select-none font-medium text-slate-700 dark:text-slate-300
              `}
        >
          {/* Custom Checkbox Input */}
          <div className="relative flex items-center">
            <input
              type="checkbox"
              className="sr-only"
              checked={checked}
              onChange={() => onChange(!checked)}
            />
            <div
              className={`
                  w-4 h-4 rounded-sm border-2 flex items-center justify-center transition-all duration-200
                  ${
                    checked
                      ? "bg-indigo-600 border-indigo-600"
                      : "bg-white border-slate-200 group-hover:border-slate-300"
                  }
                `}
            >
              {checked && <Check className="w-4 h-4 text-white stroke-[3px]" />}
            </div>
          </div>

          {/* Text Content */}
          <div className="flex-1 ml-1.5 mb-0 select-none">
            {label}
          </div>
        </label>  
  );
}