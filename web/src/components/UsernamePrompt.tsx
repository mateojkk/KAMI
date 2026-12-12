import { useState } from "react";
import { setUsername, validateUsername } from "../lib/identity";

interface UsernamePromptProps {
  address: string;
  initial?: string;
  onSaved: (name: string) => void;
  onRegister?: (name: string) => void;
  onSkip?: () => void;
}

export function UsernamePrompt({ address, initial = "", onSaved, onRegister, onSkip }: UsernamePromptProps) {
  const [name, setName] = useState(initial);
  const [error, setError] = useState<string | null>(null);

  function submit() {
    const clean = name.trim().toLowerCase();
    const problem = validateUsername(clean);
    if (problem) {
      setError(problem);
      return;
    }
    setUsername(address, clean);
    onSaved(clean);
    onRegister?.(clean);
  }

  return (
    <form
      className="username-prompt"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <input
        value={name}
        onChange={(e) => {
          setName(e.target.value);
          setError(null);
        }}
        placeholder="Choose a username"
        aria-label="Choose a username"
        autoComplete="off"
        spellCheck={false}
      />
      <button type="submit" className="btn btn--primary btn--small">
        Save
      </button>
      {onSkip ? (
        <button type="button" className="btn btn--ghost btn--small" onClick={onSkip}>
          Skip
        </button>
      ) : null}
      {error ? <span className="field__error">{error}</span> : null}
    </form>
  );
}
