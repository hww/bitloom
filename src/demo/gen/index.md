# Specification index

## bitfield

- [TIMER · 64 бита](timer64.md) — `timer64`
- [UART_CTRL · 16 бит](uart_ctrl.md) — `uart_ctrl`
- [UART_CTRL при старте (EN=1, MODE=8N1)](uart_ctrl_boot.md) — `uart_ctrl_boot`

## enum

- [Операции АЛУ (OP, 4 бита)](alu_ops.md) — `alu_ops`
- [Условия (COND, 2 бита)](conds.md) — `conds`
- [Управляющие операции](ctrl_ops.md) — `ctrl_ops`
- [Режимы UART](uart_modes.md) — `uart_modes`

## encoding

- [Формат команды · 24 бита](insn.md) — `insn`

## regmap

- [Регистры UART](uart.md) — `uart`

## memmap

- [Карта памяти SoC](soc_map.md) — `soc_map`

## timing

- [SPI, режим 0: обмен одного байта](spi_mode0.md) — `spi_mode0`
- [Запись в асинхронную SRAM: setup и hold](sram_write.md) — `sram_write`
- [Wishbone: чтение с одним состоянием ожидания](wb_read.md) — `wb_read`

## fsm

- [Автомат кэша: встречные переходы](cache_fsm.md) — `cache_fsm`
- [Приёмник UART](uart_rx.md) — `uart_rx`
- [Автомат шинного мастера Wishbone](wb_master.md) — `wb_master`

## pins

- [Выводы таймера 555](ne555.md) — `ne555`
- [PCIe x1 — сигналы](pcie_x1.md) — `pcie_x1`
- [Разъём датчика](sensor.md) — `sensor`
- [Выводы UART-блока](uart_pins.md) — `uart_pins`

## const

- [Параметры SoC](limits.md) — `limits`

## connector

- [J1 — гребёнка 2×10, горизонтально](j1.md) — `j1`
- [Нумерация по рядам, pin 1 справа сверху](j1_rowwise.md) — `j1_rowwise`
- [J1 — тот же разъём, вертикально](j1_vertical.md) — `j1_vertical`
- [J2 — однорядная гребёнка](j2.md) — `j2`
- [PCIe x1 — край карты](pcie_edge.md) — `pcie_edge`
- [PCIe x1 — вертикально](pcie_edge_vertical.md) — `pcie_edge_vertical`
- [U1 — DIP-8](u1.md) — `u1`
- [U1 — DIP-8, повёрнут горизонтально](u1_horizontal.md) — `u1_horizontal`

