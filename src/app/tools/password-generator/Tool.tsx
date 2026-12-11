"use client";

/**
 * Password Generator
 * Generate secure random passwords
 */

import { useState } from "react";
import { ToolHeader } from "@/components/tools/ToolHeader";
import { Workbench } from "@/components/tools/Workbench";
import { ToolOutput } from "@/components/tools/ToolOutput";
import { ToolActions, ToolAction } from "@/components/tools/ToolActions";
import { Key, RefreshCw } from "lucide-react";
import Checkbox from "@/components/common/Checkbox";

export default function PasswordGeneratorPage() {
  const [password, setPassword] = useState("");
  const [length, setLength] = useState(16);
  const [includeUppercase, setIncludeUppercase] = useState(true);
  const [includeLowercase, setIncludeLowercase] = useState(true);
  const [includeNumbers, setIncludeNumbers] = useState(true);
  const [includeSymbols, setIncludeSymbols] = useState(true);

  const generatePassword = () => {
    const uppercase = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    const lowercase = "abcdefghijklmnopqrstuvwxyz";
    const numbers = "0123456789";
    const symbols = "!@#$%^&*()_+-=[]{}|;:,.<>?";

    let chars = "";
    if (includeUppercase) chars += uppercase;
    if (includeLowercase) chars += lowercase;
    if (includeNumbers) chars += numbers;
    if (includeSymbols) chars += symbols;

    if (chars === "") {
      setPassword("Error: Select at least one character type");
      return;
    }

    let result = "";
    const charsLength = chars.length;
    // Cryptographic randomness with rejection sampling, so no character is more likely than another.
    const limit = Math.floor(0x100000000 / charsLength) * charsLength;
    const buf = new Uint32Array(1);
    while (result.length < length) {
      crypto.getRandomValues(buf);
      if (buf[0] < limit) result += chars.charAt(buf[0] % charsLength);
    }

    setPassword(result);
  };

  const reset = () => {
    setPassword("");
    setLength(16);
    setIncludeUppercase(true);
    setIncludeLowercase(true);
    setIncludeNumbers(true);
    setIncludeSymbols(true);
  };

  const actions: ToolAction[] = [
    {
      label: "Generate",
      onClick: generatePassword,
      icon: Key,
      variant: "primary",
    },
    {
      label: "Regenerate",
      onClick: generatePassword,
      icon: RefreshCw,
      variant: "secondary",
      disabled: !password,
    },
    {
      label: "Reset",
      onClick: reset,
      icon: RefreshCw,
      variant: "secondary",
    },
  ];

  return (
    <>
      <ToolHeader title="Password Generator" description="Generate secure random passwords with customizable options" />
      <Workbench fill={false} bar={<ToolActions actions={actions} />} status={password && !password.startsWith('Error') ? `${password.length} characters` : 'Ready'}>
        <div className="pane">
          <div className="pane-head"><b>Options</b></div>
          <div className="pane-body"><div className="wb-body">
            <div className="fields" style={{ gridTemplateColumns: '1fr' }}>
              <label className="field">
                <span>Length <small>{length} characters</small></span>
                <input className="ctl" type="range" min="8" max="64" value={length} onChange={(e) => setLength(parseInt(e.target.value))} />
              </label>
              <div className="field">
                <span>Include</span>
                <div className="wb-group">
                  <Checkbox checked={includeUppercase} onChange={setIncludeUppercase} label="A–Z" />
                  <Checkbox checked={includeLowercase} onChange={setIncludeLowercase} label="a–z" />
                  <Checkbox checked={includeNumbers} onChange={setIncludeNumbers} label="0–9" />
                  <Checkbox checked={includeSymbols} onChange={setIncludeSymbols} label="!@#$…" />
                </div>
              </div>
            </div>
          </div></div>
        </div>
        <ToolOutput value={password} label="Password" placeholder="Set the length and character types, then Generate." />
      </Workbench>
    </>
  );
}
