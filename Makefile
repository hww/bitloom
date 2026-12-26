# Сборка src/<проект>/*.md -> out/<проект>/ через `buildex.py file`.
#   make                      проект demo
#   make PROJECT=other -j4    другой проект
#   make clean
# Пути с пробелами не поддерживаются (ограничение make).

HERE     := $(dir $(lastword $(MAKEFILE_LIST)))
BUILDEX  ?= $(HERE)buildex.py
PYTHON   ?= python3
PROJECT  ?= demo
DOC_DIR  ?= src/$(PROJECT)
OUT      ?= out/$(PROJECT)
GEN      ?= $(OUT)/gen
INCLUDES ?= $(DOC_DIR) $(DOC_DIR)/spec plugins
# общие зависимости всех документов; PRELUDE= оставит только то, что объявлено через {{require:}}
PRELUDE  ?= $(sort $(wildcard $(DOC_DIR)/spec/*.yaml $(DOC_DIR)/spec/*.yml \
                              plugins/[!_]*.py $(DOC_DIR)/plugins/[!_]*.py))
# язык берётся из buildex.yaml проекта, если он есть
DOCLANG  ?= $(or $(shell sed -n "s/^lang:[[:space:]]*[\"']*\([a-z]*\).*/\1/p" $(DOC_DIR)/buildex.yaml 2>/dev/null),en)
DOCS     ?= $(shell find $(DOC_DIR) \( -name gen -o -name images -o -name spec -o -name plugins \) -prune \
                    -o -name '*.md' ! -name README.md -print 2>/dev/null)

TARGETS := $(patsubst $(DOC_DIR)/%.md,$(OUT)/%.md,$(DOCS))
DEPDIR  := $(OUT)/.deps
DEPS    := $(patsubst $(OUT)/%.md,$(DEPDIR)/%.d,$(TARGETS))
FLAGS    = $(addprefix -I ,$(INCLUDES)) $(addprefix --require ,$(PRELUDE)) --gen $(GEN) --lang $(DOCLANG)
STAMP   := $(DEPDIR)/flags
MARK    := $(OUT)/.buildex-out

.PHONY: all clean FORCE
.DEFAULT_GOAL := all

all: $(TARGETS)
	@$(if $(TARGETS),:,echo "no .md files in $(DOC_DIR)"; exit 1)

$(TARGETS): $(OUT)/%.md: $(DOC_DIR)/%.md $(STAMP)
	$(PYTHON) $(BUILDEX) file $< -o $@ $(FLAGS) --deps $(DEPDIR)/$*.d

# пересборка при смене параметров или набора спецификаций
$(STAMP): FORCE
	@test -e $(OUT) || { mkdir -p $(OUT) && touch $(MARK); }
	@mkdir -p $(@D)
	@echo '$(FLAGS)' | cmp -s - $@ || echo '$(FLAGS)' > $@

# удаляет OUT, только если его создала эта сборка
clean:
	@if [ -f $(MARK) ]; then rm -rf $(OUT); else echo "$(OUT): not created by this Makefile, not removed"; fi

-include $(DEPS)