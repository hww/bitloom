**Автомат кэша: встречные переходы**

| State | Output | Description |
| --- | --- | --- |
| <a id="C_IDLE"></a>**C_IDLE** (initial) | — | — |
| <a id="C_FILL"></a>**C_FILL** | — | — |
| <a id="C_WB"></a>**C_WB** | — | — |

| From | To | Condition | Action |
| --- | --- | --- | --- |
| C_IDLE | C_FILL | miss | — |
| C_FILL | C_IDLE | ack | — |
| C_IDLE | C_WB | flush & dirty | — |
| C_WB | C_IDLE | ack | — |
