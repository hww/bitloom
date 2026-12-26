**Автомат шинного мастера Wishbone**

| State | Output | Description |
| --- | --- | --- |
| <a id="IDLE"></a>**IDLE** (initial) | cyc=0 | Ожидание запроса |
| <a id="REQ"></a>**REQ** | cyc=1 stb=1 | Выставлен запрос |
| <a id="WAIT"></a>**WAIT** | cyc=1 | Ожидание ACK |
| <a id="DONE"></a>**DONE** | valid=1 | Данные приняты |
| <a id="ERR"></a>**ERR** | err=1 | Таймаут шины |

| From | To | Condition | Action |
| --- | --- | --- | --- |
| IDLE | REQ | start | latch addr |
| IDLE | REQ | retry | reuse addr |
| IDLE | IDLE | !start | — |
| REQ | WAIT | — | — |
| WAIT | WAIT | !ack & !timeout | — |
| WAIT | DONE | ack | latch data |
| WAIT | ERR | timeout | — |
| DONE | IDLE | — | — |
| ERR | IDLE | clear | — |
