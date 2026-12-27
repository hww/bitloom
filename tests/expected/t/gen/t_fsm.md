**Controller FSM**

| State | Output | Description |
| --- | --- | --- |
| <a id="IDLE"></a>**IDLE** (initial) | busy=0 | — |
| <a id="RUN"></a>**RUN** | busy=1 | — |
| <a id="DONE"></a>**DONE** | — | — |

| From | To | Condition | Action |
| --- | --- | --- | --- |
| IDLE | RUN | start | load |
| RUN | RUN | !last | — |
| RUN | DONE | last | — |
| DONE | IDLE | — | — |
