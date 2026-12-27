**Загрузка блока**

| # | From | To | Message | When | Note |
| --- | --- | --- | --- | --- | --- |
| 1 | CPU | AMEB slot | LOAD ([`spi_cmd`](spi_cmd.md)) | — | — |
| 2 | CPU | AMEB slot | STATUS? | loop: BUSY = 1 | — |
| 3 | AMEB slot | CPU | [`spi_status`](spi_status.md) | loop: BUSY = 1 | — |
| 4 | CPU | CPU | блок принят | alt: ERR = 0 | — |
| 5 | CPU | AMEB slot | повтор ([`spi_cmd`](spi_cmd.md)) | else: not (ERR = 0) | (lost) |
