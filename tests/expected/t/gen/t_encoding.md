**Instruction formats**

| Format | Selector | Description |
| --- | --- | --- |
| <a id="alu"></a>**alu** | `OPC=0` | — |
| <a id="jmp"></a>**jmp** | `OPC=1` | — |

**alu** (`OPC=0`)

| Field | Bits | Width | Fixed | Description |
| --- | --- | --- | --- | --- |
| <a id="OPC"></a>**OPC** | [15:14] | 2 | 00b | Format selector |
| <a id="RD"></a>**RD** | [13:10] | 4 | — | — |
| <a id="IMM"></a>**IMM** | [9:0] | 10 | — | Immediate |

**jmp** (`OPC=1`)

| Field | Bits | Width | Fixed | Description |
| --- | --- | --- | --- | --- |
| <a id="OPC"></a>**OPC** | [15:14] | 2 | 01b | Format selector |
| <a id="ADDR"></a>**ADDR** | [13:0] | 14 | — | — |
