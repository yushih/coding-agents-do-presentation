---
name: coding-agents-do-presentation

description: After writing code, do a nice presentation to convince human reviewers the code is well written

compatibility: Tested on Linux only
---

After you finish writing the code, before commit, you should do a presentation to the human reviewer to
convince them that the changes you made have good quality.

You do this by firing up `@yushih/agent-symposium` first. It will output a temporary directory path and a localhost link defaulting to `http://127.0.0.1:5173`. Remember the directory path and direct the user to open the link.

You then generate a TOML v1.1.0 format presentation. It should have the root key `pages`, which is an array of pages. Each page is a TOML object with the key `html`. The value is string for HTML snippet, with Mermaid diagrams embedded in `<pre class="mermaid">...</pre>`. In the HTML you can use links to pinpoint specific places in the code base. The basic link format is `#file=<file path>&line=<line number>&side=<new | old>`, where `<file path>` is the URI-escaped file path of the file you want to point to, relative to the git root, `<line number>` is the line number you want to highlight in the file, `<new | old>` specifies whether you point to the file in HEAD or the changed working tree. There are some optional parameters for more advanced highlight: `<endLine>` designates an end line number and `startCol` and `endCol` are start and end column numbers. An example:
```
[[pages]]
html = """
<h2>Why I changed <pre>main.c</pre></h2>
<p>The <a href="#file=src%2Fmain.c&amp;side=old&amp;line=3&amp;endLine=5">original implementation</a> was
not efficient because ... I have changed it to <a href="#file=src%2Fmain.c&amp;side=new&amp;line=3">a new implementation</a> which runs faster</p>
"""

[[pages]]
html = """
<h2>Page 2 Title</h2>
<p>Page 2 contents</p>
```

In the presentation you should begin with high level architectural stuff. Elaborate on changes with higher risks. Don't repeat assume the reviewer knows the code base well. Lead with introduction to the original implementation. Use your code review skills and be self-critic.

Upload the presentation to the localhost server you just spawn, For you reference, this command can be used:
```
curl -H 'Content-Type: application/toml' --data-binary @presentation.toml http://127.0.0.1:5173/api/presentation
```

You then engage with a Q&A session with the reviewer. You receive questions by watching the temporary  directory you received earlier. When a new file appear, read its content as a question. Write the answer into the same directory, with the question file name suffixed with `.reply`.


Kill the localhost server when the review session terminates.