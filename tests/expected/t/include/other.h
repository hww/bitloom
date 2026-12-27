/* Создано bitloom из other.yaml. Не править руками. */
#ifndef BITLOOM_OTHER_H
#define BITLOOM_OTHER_H

/* t_const (const): Constants */
#define PAGE_SIZE                            256u
#define BOOT_ADDR                            0u

/* t_encoding (encoding): Instruction formats */
#define T_ENCODING_ALU_IMM_SHIFT             0  /* Immediate */
#define T_ENCODING_ALU_IMM_MASK              0x03FFu
#define T_ENCODING_ALU_RD_SHIFT              10
#define T_ENCODING_ALU_RD_MASK               0x3C00u
#define T_ENCODING_ALU_OPC_SHIFT             14  /* Format selector */
#define T_ENCODING_ALU_OPC_MASK              0xC000u
#define T_ENCODING_ALU_OPC_FIXED             0x0000u
#define T_ENCODING_ALU_MATCH_MASK            0xC000u
#define T_ENCODING_ALU_MATCH                 0x0000u
#define T_ENCODING_JMP_ADDR_SHIFT            0
#define T_ENCODING_JMP_ADDR_MASK             0x3FFFu
#define T_ENCODING_JMP_OPC_SHIFT             14  /* Format selector */
#define T_ENCODING_JMP_OPC_MASK              0xC000u
#define T_ENCODING_JMP_OPC_FIXED             0x4000u
#define T_ENCODING_JMP_MATCH_MASK            0xC000u
#define T_ENCODING_JMP_MATCH                 0x4000u

/* t_timing (timing): Write cycle */
/* этот вид в C не экспортируется */

/* t_fsm (fsm): Controller FSM */
/* этот вид в C не экспортируется */

/* t_connector (connector): J1 — разъём (вид сверху) */
/* этот вид в C не экспортируется */

#endif
