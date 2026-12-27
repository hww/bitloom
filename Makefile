# Makefile репозитория самого bitloom: демо из src/ плюс тесты
include bitloom.mk

ifndef PROJECT
.PHONY: test test-update
test:
	$(PYTHON) $(TOOL)tests/run.py
test-update:
	$(PYTHON) $(TOOL)tests/run.py --update
endif
