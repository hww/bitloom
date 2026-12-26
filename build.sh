rm -rf out/demo      # один раз: убрать результат старой раскладки
make -j4             # src/demo → out/demo
make PROJECT=other