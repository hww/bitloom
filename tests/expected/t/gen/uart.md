**Регистры UART**

| Offset | Name | Access | Reset | Description |
| --- | --- | --- | --- | --- |
| `0x00` | <a id="DATA"></a>**DATA** | rw | — | Данные |
| `0x04` | <a id="STATUS"></a>**STATUS** | ro | 0x0001 | Статус |
| `0x08` | <a id="CTRL"></a>**CTRL** | rw | — | Управление |
| `0x0C` | <a id="BAUD"></a>**BAUD** | rw | 0x01B2 | Делитель скорости |

**DATA** (`0x00`)

| Field | Bits | Width | Description |
| --- | --- | --- | --- |
| <a id="RSV"></a>**RSV** | [15:8] | 8 | Reserved |
| <a id="D"></a>**D** | [7:0] | 8 | — |

**STATUS** (`0x04`)

| Field | Bits | Width | Description |
| --- | --- | --- | --- |
| <a id="RSV"></a>**RSV** | [15:3] | 13 | Reserved |
| <a id="OVR"></a>**OVR** | [2] | 1 | — |
| <a id="RXF"></a>**RXF** | [1] | 1 | — |
| <a id="TXE"></a>**TXE** | [0] | 1 | — |

**CTRL** (`0x08`)

| Field | Bits | Width | Access | Reset | Description |
| --- | --- | --- | --- | --- | --- |
| <a id="DIV"></a>**DIV** | [15:8] | 8 | rw | 0x1B | Делитель частоты |
| <a id="RSV"></a>**RSV** | [7:5] | 3 | — | — | Reserved |
| <a id="TXI"></a>**TXI** | [4] | 1 | w1c | 0 | Флаг конца передачи |
| <a id="IRQE"></a>**IRQE** | [3] | 1 | rw | 0 | Разрешить прерывание |
| <a id="MODE"></a>**MODE** | [2:1] | 2 | rw | 0x0 | Формат кадра [`uart_modes`](uart_modes.md) |
| <a id="EN"></a>**EN** | [0] | 1 | rw | 0 | Включить |
