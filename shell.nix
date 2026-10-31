# Development shell for NixOS: the tools the demo needs, without changing the system configuration.
#
#   nix-shell            then run the npm commands from the README
#
# Docker still comes from the system configuration: see "Run the demo on NixOS" in README.md. The
# Compact CLI is installed with its own installer, whose binaries are static and run on NixOS as
# they are.
{ pkgs ? import <nixpkgs> { } }:

pkgs.mkShell {
  packages = [
    pkgs.nodejs_22 # Node.js 22, as Midnight.js requires
    pkgs.git
    pkgs.curl # for the Compact installer
    pkgs.cacert # CA certificates, so npm can reach its registry even in `nix-shell --pure`
  ];

  shellHook = ''
    # The Compact installer puts `compact` in ~/.local/bin.
    export PATH="$HOME/.local/bin:$PATH"

    # Biome (the linter) picks its glibc binary, which needs /lib64/ld-linux-x86-64.so.2: NixOS
    # only has it with programs.nix-ld. Its static musl binary runs everywhere, so use that one
    # when npm has installed it (after `npm install`).
    biome_static="$PWD/node_modules/@biomejs/cli-linux-x64-musl/biome"
    if [ -x "$biome_static" ]; then
      export BIOME_BINARY="$biome_static"
    else
      echo "After 'npm install', leave this shell and enter it again, so the linter can run on NixOS."
    fi
  '';
}
