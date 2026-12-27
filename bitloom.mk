# bitloom.mk — общая сборка для всех репозиториев документации. В их Makefile:
#     BITLOOM_HOME ?= tools/bitloom
#     include $(BITLOOM_HOME)/bitloom.mk
# Раскладка репозитория: src/<проект>/**.{md,org} -> out/<проект>/
#   make -j4          всё
#   make gpu          один проект
#   make -k           не останавливаться на проекте с ошибкой
#   make html         экспортировать .org в HTML (нужен Emacs)
#   make check        собрать всё и найти битые ссылки
#   make clean
# Пути с пробелами не поддерживаются (ограничение make).

# TOOL — где лежит инструмент, SELF — Makefile репозитория (для рекурсивных вызовов)
TOOL     := $(dir $(lastword $(MAKEFILE_LIST)))
SELF     := $(firstword $(MAKEFILE_LIST))
BITLOOM  ?= $(TOOL)bitloom.py
PYTHON   ?= python3
EMACS    ?= emacs
PROJECTS ?= $(notdir $(patsubst %/,%,$(wildcard src/*/)))
# плагины инструмента и репозитория; abspath убирает повтор, когда это одна и та же папка
PLUGINS   = $(sort $(abspath $(wildcard $(TOOL)plugins/[!_]*.py plugins/[!_]*.py)))

.DEFAULT_GOAL := all

ifndef PROJECT
# ---------- верхний уровень: по очереди вызывает себя для каждого проекта ----------
.PHONY: all clean check html $(PROJECTS)
all: $(PROJECTS)
$(PROJECTS):
	+@$(MAKE) --no-print-directory -f $(SELF) PROJECT=$@
clean:
	+@for p in $(PROJECTS); do $(MAKE) --no-print-directory -f $(SELF) PROJECT=$$p clean; done
html:
	+@for p in $(PROJECTS); do $(MAKE) --no-print-directory -f $(SELF) PROJECT=$$p html || exit 1; done
check: all
	$(PYTHON) $(TOOL)check_links.py out $(wildcard README.md)

else
# ---------- один проект ----------
DOC_DIR  := src/$(PROJECT)
OUT      := out/$(PROJECT)
GEN      := $(OUT)/gen
INCLUDES := $(DOC_DIR) $(DOC_DIR)/spec plugins $(TOOL)plugins
PRELUDE  := $(sort $(wildcard $(DOC_DIR)/spec/*.yaml $(DOC_DIR)/spec/*.yml \
                              $(DOC_DIR)/plugins/[!_]*.py)) $(PLUGINS)
DOCLANG  := $(or $(shell sed -n "s/^lang:[[:space:]]*[\"']*\([a-z]*\).*/\1/p" $(DOC_DIR)/bitloom.yaml 2>/dev/null),en)
DOCS     := $(shell find $(DOC_DIR) \( -name gen -o -name images -o -name spec -o -name plugins \) -prune \
                    -o -type f -name '*.md' -print)
ORGS     := $(shell find $(DOC_DIR) \( -name gen -o -name images -o -name spec -o -name plugins \) -prune \
                    -o -type f -name '*.org' -print)
IMAGES   := $(shell find $(DOC_DIR)/images -type f 2>/dev/null)

TARGETS  := $(patsubst $(DOC_DIR)/%.md,$(OUT)/%.md,$(DOCS))
ORG_OUT  := $(patsubst $(DOC_DIR)/%.org,$(OUT)/%.org,$(ORGS))
HTML     := $(ORG_OUT:.org=.html)
COPIES   := $(patsubst $(DOC_DIR)/%,$(OUT)/%,$(IMAGES))
DEPDIR   := $(OUT)/.deps
FLAGS     = $(addprefix -I ,$(INCLUDES)) $(addprefix --require ,$(PRELUDE)) --gen $(GEN) --lang $(DOCLANG)
STAMP    := $(DEPDIR)/flags
MARK     := $(OUT)/.bitloom-out

.PHONY: all clean html FORCE
all: $(TARGETS) $(ORG_OUT) $(COPIES)
html: $(HTML) $(COPIES)

$(TARGETS): $(OUT)/%.md: $(DOC_DIR)/%.md $(STAMP)
	$(PYTHON) $(BITLOOM) file $< -o $@ $(FLAGS) --deps $(DEPDIR)/$*.d

$(ORG_OUT): $(OUT)/%.org: $(DOC_DIR)/%.org $(STAMP)
	$(PYTHON) $(BITLOOM) file $< -o $@ $(FLAGS) --deps $(DEPDIR)/$*.org.d

$(HTML): %.html: %.org $(TOOL)org-html.el
	$(EMACS) -Q --batch -l $(TOOL)org-html.el --visit $< -f bitloom-export-html

# images/ копируется целиком: на часть картинок ссылаются из HTML
$(COPIES): $(OUT)/%: $(DOC_DIR)/% $(STAMP)
	@mkdir -p $(@D)
	cp $< $@

$(STAMP): FORCE
	@test -e $(OUT) || { mkdir -p $(OUT) && touch $(MARK); }
	@mkdir -p $(@D)
	@echo '$(FLAGS)' | cmp -s - $@ || echo '$(FLAGS)' > $@

clean:
	@if [ -f $(MARK) ]; then rm -rf $(OUT); elif [ -e $(OUT) ]; then echo "$(OUT): not created by this Makefile, not removed"; fi

-include $(patsubst $(OUT)/%.md,$(DEPDIR)/%.d,$(TARGETS)) $(patsubst $(OUT)/%.org,$(DEPDIR)/%.org.d,$(ORG_OUT))
endif