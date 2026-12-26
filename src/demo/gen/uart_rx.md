**Приёмник UART**

| State | Output | Description |
| --- | --- | --- |
| <a id="IDLE"></a>**IDLE** (initial) | — | — |
| <a id="START"></a>**START** | — | — |
| <a id="DATA"></a>**DATA** | — | — |
| <a id="STOP"></a>**STOP** | — | — |

| From | To | Condition | Action |
| --- | --- | --- | --- |
| IDLE | START | rx == 0 | — |
| START | DATA | mid-bit | cnt = 0 |
| START | IDLE | rx == 1 | glitch |
| DATA | DATA | cnt < 7 | shift |
| DATA | STOP | cnt == 7 | — |
| STOP | IDLE | rx == 1 | rxf = 1 |
