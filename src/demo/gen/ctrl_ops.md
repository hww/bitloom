**Управляющие операции**

| Код | Name | Действие |
| --- | --- | --- |
| 0 | <a id="NOP"></a>**NOP** | Ничего |
| 1 | <a id="JMP"></a>**JMP** | PC = ADDR |
| 2 | <a id="CALL"></a>**CALL** | SHADOW = PC+1; PC = ADDR |
| 3 | <a id="RET"></a>**RET** | PC = SHADOW |
| 4 | <a id="JMPR"></a>**JMPR** | PC = регистр REG |
