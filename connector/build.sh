#!/bin/zsh
# makes connector/aya-editor.mcpb (the file Claude installs) from connector/src
cd ${0:A:h}/src && rm -f ../aya-editor.mcpb && zip -qr -X ../aya-editor.mcpb . -x '*.DS_Store' && ls -l ../aya-editor.mcpb
