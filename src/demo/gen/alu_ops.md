**Операции АЛУ (OP, 4 бита)**

| Value | Name | Description | Flags |
| --- | --- | --- | --- |
| 0x0 | <a id="MOV"></a>**MOV** | d = s | Z N |
| 0x1 | <a id="AND"></a>**AND** | d = d & s | Z N |
| 0x2 | <a id="OR"></a>**OR** | d = d \| s | Z N |
| 0x3 | <a id="XOR"></a>**XOR** | d = d ^ s | Z N |
| 0x4 | <a id="ADD"></a>**ADD** | d = d + s | Z N C V |
| 0x5 | <a id="SUB"></a>**SUB** | d = d - s | Z N C V |
| 0x6 | <a id="CMP"></a>**CMP** | SUB без записи | Z N C V |
| 0x7..0xF | <a id="reserved"></a>**reserved** | — | — |

**Notes:**

- Запись в регистр ZERO отбрасывается.
- Флаги обновляются только при F=1 (CMP — всегда).
