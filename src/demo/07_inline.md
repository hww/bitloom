# Inline definition

```yaml bitloom
kind: bitfield
name: ctrl
width: 8
fields:
  - {name: MODE, bits: [2, 0]}
  - {name: RSV, bits: [7, 3], reserved: true}
```

{{auto:ctrl}}