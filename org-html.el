;;; org-html.el --- экспорт собранного bitloom .org в HTML  -*- lexical-binding: t -*-
(require 'ox-html)

(setq org-export-use-babel nil                 ; код из документа при экспорте не выполняется
      org-export-with-sub-superscripts '{}     ; uart_ctrl остаётся uart_ctrl; индексы — a_{1}
      org-html-validation-link nil
      org-html-htmlize-output-type nil
      org-html-table-default-attributes '(:border "0" :cellspacing "0")
      org-html-head-include-default-style nil
      org-html-head-include-scripts nil
      org-html-head "<meta name=\"color-scheme\" content=\"light\">
<style>
body{background:#faf9f5;color:#1f1e1b;font:16px/1.65 -apple-system,\"Segoe UI\",Roboto,sans-serif;max-width:860px;margin:0 auto;padding:32px}
h1,h2,h3{font-weight:600;line-height:1.3}
a{color:#b4532f}
code{background:#f0eee6;border-radius:4px;padding:1px 5px;font-size:.9em}
pre{background:#f0eee6;border-radius:8px;padding:14px;overflow-x:auto}
table{border-collapse:collapse;margin:1em 0;display:block;overflow-x:auto}
caption{font-weight:600;text-align:left;white-space:nowrap;padding:6px 0}
th,td{border-bottom:1px solid #e4e1d8;padding:6px 16px 6px 0;text-align:left;vertical-align:top}
.org-right{text-align:right}
img,object{max-width:100%;height:auto}
.figure p{margin:.4em 0}
.figure{text-align:center}.org-center{text-align:center;font-size:.85em;color:#5f5c54}
</style>")

;; формулы
(defun bitloom--pandoc-mathml (latex)
  (let ((pandoc (or (executable-find "pandoc") "/usr/bin/pandoc")))
    (if (file-executable-p pandoc)
        (with-temp-buffer
          (insert latex)
          (if (zerop (call-process-region (point-min) (point-max)
                                          pandoc t t nil
                                          "-f" "latex" "-t" "html" "--mathml"))
              (replace-regexp-in-string "</?p>" "" (string-trim (buffer-string)))
            (org-html-encode-plain-text latex)))
      (org-html-encode-plain-text latex))))

(defun org-html-latex-fragment (latex-fragment _contents _info)
  (bitloom--pandoc-mathml (org-element-property :value latex-fragment)))

(defun org-html-latex-environment (latex-environment _contents _info)
  (bitloom--pandoc-mathml (org-element-property :value latex-environment)))




;; по умолчанию org пишет «Рис. 1.: …»
(dolist (pair '(("Figure %d:" . "Рис. %d:") ("Table %d:" . "Таблица %d:")))
  (let ((ru (assoc "ru" (cdr (assoc (car pair) org-export-dictionary)))))
    (when ru (setcdr ru (list :html (cdr pair) :default (cdr pair))))))

(defun bitloom-export-html ()
  "Экспортировать текущий .org в .html рядом с ним."
  (org-html-export-to-html))
