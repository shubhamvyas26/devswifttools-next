---
title: Command pattern
summary: >-
  Turn an action into an object you can store, undo, queue or replay: a
  text editor whose undo button only worked for typing, rebuilt so every
  edit is a command that knows how to reverse itself.
status: published
updated: '2026-12-07'
level: intermediate
---
## The change request

A small text editor supports typing and deleting. Undo was added as a special case: the editor remembered the last typed text and removed it. Then users asked for undo after **delete**, then **redo**, then undoing several steps in a row. Each request added another `if last_action == ...` branch, and redo after delete still restored the wrong text.

The real problem is that an action happens and then is gone. To undo it, you need a record of **what was done**, with enough information to reverse it.

## The pattern

The **command pattern** wraps a request in an object. A command has an `execute` method and, when it can be undone, an `undo` method. It keeps whatever it needs to reverse itself, such as the text it deleted. A **history** (the invoker) runs commands and keeps them on a stack:

- **Undo:** pop the last command, call its `undo`, and push it onto the redo stack.
- **Redo:** pop from the redo stack, `execute` it again, and push it back onto the undo stack.
- **A new command** clears the redo stack, because the redone future no longer follows from the present.

![Diagram: the History object runs commands and keeps undo and redo stacks; Insert and Delete are commands with execute and undo, and Delete remembers the text it removed so it can put it back](/diagrams/lld/command-pattern.svg)

## The code

`Doc` holds the text. `Insert` and `Delete` are commands; `Delete` saves the removed text the first time it runs, so `undo` can put it back. The tests type, delete, undo twice, redo, and check that a new edit clears redo.


```go
package main

import "fmt"

type Doc struct{ Text string }

type Command interface {
	Execute(d *Doc)
	Undo(d *Doc)
}

type Insert struct {
	Pos  int
	Text string
}

func (c *Insert) Execute(d *Doc) { d.Text = d.Text[:c.Pos] + c.Text + d.Text[c.Pos:] }
func (c *Insert) Undo(d *Doc)    { d.Text = d.Text[:c.Pos] + d.Text[c.Pos+len(c.Text):] }

type Delete struct {
	Pos, Len int
	removed  string // filled in by Execute, used by Undo
}

func (c *Delete) Execute(d *Doc) {
	c.removed = d.Text[c.Pos : c.Pos+c.Len]
	d.Text = d.Text[:c.Pos] + d.Text[c.Pos+c.Len:]
}
func (c *Delete) Undo(d *Doc) { d.Text = d.Text[:c.Pos] + c.removed + d.Text[c.Pos:] }

// History is the invoker: it runs commands and can undo and redo them.
type History struct {
	doc        *Doc
	undo, redo []Command
}

func (h *History) Run(c Command) {
	c.Execute(h.doc)
	h.undo = append(h.undo, c)
	h.redo = nil // a new edit makes the old redo list meaningless
}

func (h *History) Undo() bool {
	if len(h.undo) == 0 {
		return false
	}
	c := h.undo[len(h.undo)-1]
	h.undo = h.undo[:len(h.undo)-1]
	c.Undo(h.doc)
	h.redo = append(h.redo, c)
	return true
}

func (h *History) Redo() bool {
	if len(h.redo) == 0 {
		return false
	}
	c := h.redo[len(h.redo)-1]
	h.redo = h.redo[:len(h.redo)-1]
	c.Execute(h.doc)
	h.undo = append(h.undo, c)
	return true
}

// --- tests ---
func main() {
	doc := &Doc{}
	h := &History{doc: doc}
	expect := func(want string) {
		if doc.Text != want {
			panic(fmt.Sprintf("got %q, want %q", doc.Text, want))
		}
	}
	h.Run(&Insert{0, "hello world"})
	h.Run(&Delete{Pos: 5, Len: 6})
	expect("hello")
	h.Undo()
	expect("hello world")
	h.Undo()
	expect("")
	h.Redo()
	expect("hello world")
	h.Run(&Insert{0, ">> "})
	expect(">> hello world")
	if h.Redo() {
		panic("a new edit should clear redo")
	}
	h.Undo()
	h.Undo()
	if h.Undo() {
		panic("nothing left to undo")
	}
	expect("")
	fmt.Println("ok")
}
```

```javascript
class Insert {
  constructor(pos, text) {
    this.pos = pos;
    this.text = text;
  }
  execute(doc) {
    doc.text = doc.text.slice(0, this.pos) + this.text + doc.text.slice(this.pos);
  }
  undo(doc) {
    doc.text = doc.text.slice(0, this.pos) + doc.text.slice(this.pos + this.text.length);
  }
}

class Delete {
  constructor(pos, len) {
    this.pos = pos;
    this.len = len;
  }
  execute(doc) {
    this.removed = doc.text.slice(this.pos, this.pos + this.len); // remembered for undo
    doc.text = doc.text.slice(0, this.pos) + doc.text.slice(this.pos + this.len);
  }
  undo(doc) {
    doc.text = doc.text.slice(0, this.pos) + this.removed + doc.text.slice(this.pos);
  }
}

class History {
  #undo = [];
  #redo = [];
  constructor(doc) {
    this.doc = doc;
  }
  run(cmd) {
    cmd.execute(this.doc);
    this.#undo.push(cmd);
    this.#redo = []; // a new edit makes the old redo list meaningless
  }
  undo() {
    const cmd = this.#undo.pop();
    if (!cmd) return false;
    cmd.undo(this.doc);
    this.#redo.push(cmd);
    return true;
  }
  redo() {
    const cmd = this.#redo.pop();
    if (!cmd) return false;
    cmd.execute(this.doc);
    this.#undo.push(cmd);
    return true;
  }
}

// --- tests ---
const doc = { text: '' };
const h = new History(doc);
const expect = (want) => {
  if (doc.text !== want) throw new Error(`got ${JSON.stringify(doc.text)}, want ${JSON.stringify(want)}`);
};
h.run(new Insert(0, 'hello world'));
h.run(new Delete(5, 6));
expect('hello');
h.undo();
expect('hello world');
h.undo();
expect('');
h.redo();
expect('hello world');
h.run(new Insert(0, '>> '));
expect('>> hello world');
if (h.redo()) throw new Error('a new edit should clear redo');
h.undo();
h.undo();
if (h.undo()) throw new Error('nothing left to undo');
expect('');
console.log('ok');
```

```python
class Doc:
    def __init__(self):
        self.text = ""


class Insert:
    def __init__(self, pos, text):
        self.pos, self.text = pos, text

    def execute(self, doc):
        doc.text = doc.text[:self.pos] + self.text + doc.text[self.pos:]

    def undo(self, doc):
        doc.text = doc.text[:self.pos] + doc.text[self.pos + len(self.text):]


class Delete:
    def __init__(self, pos, length):
        self.pos, self.length = pos, length
        self.removed = ""

    def execute(self, doc):
        self.removed = doc.text[self.pos:self.pos + self.length]  # remembered for undo
        doc.text = doc.text[:self.pos] + doc.text[self.pos + self.length:]

    def undo(self, doc):
        doc.text = doc.text[:self.pos] + self.removed + doc.text[self.pos:]


class History:
    def __init__(self, doc):
        self.doc = doc
        self._undo, self._redo = [], []

    def run(self, cmd):
        cmd.execute(self.doc)
        self._undo.append(cmd)
        self._redo.clear()  # a new edit makes the old redo list meaningless

    def undo(self):
        if not self._undo:
            return False
        cmd = self._undo.pop()
        cmd.undo(self.doc)
        self._redo.append(cmd)
        return True

    def redo(self):
        if not self._redo:
            return False
        cmd = self._redo.pop()
        cmd.execute(self.doc)
        self._undo.append(cmd)
        return True

# --- tests ---
doc = Doc()
h = History(doc)
h.run(Insert(0, "hello world"))
h.run(Delete(5, 6))
assert doc.text == "hello"
h.undo(); assert doc.text == "hello world"
h.undo(); assert doc.text == ""
h.redo(); assert doc.text == "hello world"
h.run(Insert(0, ">> "))
assert doc.text == ">> hello world"
assert not h.redo(), "a new edit should clear redo"
h.undo(); h.undo()
assert not h.undo() and doc.text == ""
print("ok")
```

```java
import java.util.ArrayDeque;
import java.util.Deque;

class Doc {
    String text = "";
}

interface Command {
    void execute(Doc d);
    void undo(Doc d);
}

class Insert implements Command {
    private final int pos;
    private final String text;
    Insert(int pos, String text) { this.pos = pos; this.text = text; }
    public void execute(Doc d) { d.text = d.text.substring(0, pos) + text + d.text.substring(pos); }
    public void undo(Doc d) { d.text = d.text.substring(0, pos) + d.text.substring(pos + text.length()); }
}

class Delete implements Command {
    private final int pos, len;
    private String removed = ""; // filled in by execute, used by undo
    Delete(int pos, int len) { this.pos = pos; this.len = len; }
    public void execute(Doc d) {
        removed = d.text.substring(pos, pos + len);
        d.text = d.text.substring(0, pos) + d.text.substring(pos + len);
    }
    public void undo(Doc d) { d.text = d.text.substring(0, pos) + removed + d.text.substring(pos); }
}

class History {
    private final Doc doc;
    private final Deque<Command> undo = new ArrayDeque<>(), redo = new ArrayDeque<>();
    History(Doc doc) { this.doc = doc; }

    void run(Command c) {
        c.execute(doc);
        undo.push(c);
        redo.clear(); // a new edit makes the old redo list meaningless
    }

    boolean undo() {
        Command c = undo.poll();
        if (c == null) return false;
        c.undo(doc);
        redo.push(c);
        return true;
    }

    boolean redo() {
        Command c = redo.poll();
        if (c == null) return false;
        c.execute(doc);
        undo.push(c);
        return true;
    }
}

// --- tests ---
class Main {
    static void expect(Doc d, String want) {
        if (!d.text.equals(want)) throw new RuntimeException("got '" + d.text + "', want '" + want + "'");
    }

    public static void main(String[] args) {
        Doc doc = new Doc();
        History h = new History(doc);
        h.run(new Insert(0, "hello world"));
        h.run(new Delete(5, 6));
        expect(doc, "hello");
        h.undo();
        expect(doc, "hello world");
        h.undo();
        expect(doc, "");
        h.redo();
        expect(doc, "hello world");
        h.run(new Insert(0, ">> "));
        expect(doc, ">> hello world");
        if (h.redo()) throw new RuntimeException("a new edit should clear redo");
        h.undo();
        h.undo();
        if (h.undo()) throw new RuntimeException("nothing left to undo");
        expect(doc, "");
        System.out.println("ok");
    }
}
```

## How the code works

Each command carries its arguments (`pos`, `text`) and, for `Delete`, the text it removed. That stored text is what makes undo possible: deleting is lossy, so the command has to keep what it destroyed. `Insert` needs nothing extra, because its own `text` says how much to remove.

`History` never looks inside a command. It only calls `execute` and `undo` and moves commands between two stacks. Adding a "make bold" or "replace all" action means writing one new command class; undo and redo work for it straight away.

The walkthrough in the tests:

| Step | Text | Undo stack | Redo stack |
|---|---|---|---|
| insert "hello world" | `hello world` | Insert | — |
| delete 6 chars at 5 | `hello` | Insert, Delete | — |
| undo | `hello world` | Insert | Delete |
| undo | (empty) | — | Delete, Insert |
| redo | `hello world` | Insert | Delete |
| insert ">> " at 0 | `>> hello world` | Insert, Insert | — (cleared) |

## Other uses of the same idea

Because a command is a plain object, it can be stored and moved around:

- **Queues and job runners:** a background job is a command put on a queue and executed by a worker later.
- **Retries and audit logs:** keep the command, and you can run it again or show who did what.
- **Macros and scripting:** a list of commands is a recorded macro.
- **Transactions:** run several commands; if one fails, undo the ones that succeeded, in reverse order.

## When not to use it

- **Nothing to undo, queue or log.** A direct method call is simpler.
- **When snapshots are cheaper.** For small state, saving a copy before each change (the memento pattern) is simpler than writing an `undo` for every action. Commands win when state is large and each change is small.

## Related patterns

- **Memento** saves a snapshot of state for undo, instead of reversing each action.
- **Strategy** objects are also "behaviour as an object", but they're chosen to *do* a job, not stored as a record of a job that was done.
- **Composite:** a macro command that holds a list of commands and runs them in order is a composite of commands.

## Questions interviewers ask

- **What problem does the command pattern solve?** It turns requests into objects so they can be undone, queued, logged or replayed.
- **How does undo work?** Each command knows how to reverse itself; a history stack pops and undoes the latest one.
- **Why clear the redo stack on a new edit?** The redo list describes a future that no longer follows from the current state.
- **What must a delete command store?** The text it removed, because deleting loses information.
- **Command versus memento for undo?** Commands reverse each action; mementos restore saved snapshots.
