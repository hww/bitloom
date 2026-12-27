# Сборка всех проектов: src/<проект>/**.md -> out/<проект>/
#   make -j4          всё
#   make gpu          один проект
#   make -k           не останавливаться на проекте с ошибкой
#   make clean
#   make check        собрать всё и найти битые ссылки
#   make html         экспортировать .org в HTML (нужен Emacs)
# Пути с пробелами не поддерживаются (ограничение make).

SELF     := $(lastword $(MAKEFILE_LIST))
BITLOOM  ?= $(dir $(SELF))bitloom.py
PYTHON   ?= python3
EMACS    ?= emacs
PROJECTS ?= $(notdir $(patsubst %/,%,$(wildcard src/*/)))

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
	$(PYTHON) $(dir $(SELF))check_links.py out $(wildcard README.md)

else
# ---------- один проект ----------
DOC_DIR  := src/$(PROJECT)
OUT      := out/$(PROJECT)
GEN      := $(OUT)/gen
INCLUDES := $(DOC_DIR) $(DOC_DIR)/spec plugins
PRELUDE  := $(sort $(wildcard $(DOC_DIR)/spec/*.yaml $(DOC_DIR)/spec/*.yml \
                              plugins/[!_]*.py $(DOC_DIR)/plugins/[!_]*.py))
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

$(HTML): %.html: %.org $(dir $(SELF))org/org-html.el
	$(EMACS) -Q --batch -l $(dir $(SELF))org/org-html.el --visit $< -f bitloom-export-html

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