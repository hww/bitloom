# Inline definition

Small, single-use structures do not need a separate specification file. You can declare a `bitloom` YAML block directly inside your Markdown document: it stays hidden in the rendered output, while its diagram and table are inserted below via `\{{auto:ctrl}}`:

```yaml bitloom
kind: bitfield
name: ctrl
width: 8
fields:
  - {name: MODE, bits: [2, 0]}
  - {name: RSV, bits: [7, 3], reserved: true}
```

Any change to the YAML block updates both the SVG bitfield diagram and the Markdown register table on the next build.

{{auto:ctrl}}