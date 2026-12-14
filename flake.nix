{
  description = "Typed Postgres expression builders for Drizzle: regex match, character and byte length, boolean equivalence and IS DISTINCT FROM, for CHECK constraints and queries without SQL strings.";

  nixConfig = {
    extra-substituters = "https://nix.systemfsoftware.com";
    extra-trusted-public-keys = "nix-cache-1:wXA8I4DayNW9q6enUyQA/P/nT38pGSTLt374t3gsn7M=";
  };

  inputs = {
    core.url = "github:systemfsoftware/systemfsoftware/28c192fc592cf72cc9d4297fcd5e6540a50d52f9";
    nixpkgs.follows = "core/nixpkgs";
    pnpm-release-management.url = "github:systemfsoftware/pnpm-release-management/3da32f4fa6f01af0a9a0cdab5cc8eb5d134b2de3";
  };

  outputs = { self, core, nixpkgs, pnpm-release-management, ... }:
    let
      lib = nixpkgs.lib;
      systems = [ "x86_64-linux" "aarch64-linux" ];
      forEachSystem = fn: lib.genAttrs systems (system: fn nixpkgs.legacyPackages.${system});

      dprintOf = pkgs: core.lib.mkDprint { inherit pkgs; config = ./dprint.json; };

      workspaceOf = pkgs:
        pnpm-release-management.lib.mkPnpmWorkspacePackages {
          inherit pkgs;
          src = self;
          pname = "drizzle-pg-expressions";
          pnpm = pkgs.pnpm_12;
        };
    in
    {
      packages = forEachSystem (pkgs: workspaceOf pkgs // {
        dprint = dprintOf pkgs;
        default = dprintOf pkgs;
      });

      checks = forEachSystem (pkgs: {
        consumer-store = pnpm-release-management.lib.mkPnpmConsumerStore {
          inherit pkgs;
          src = self;
          pname = "drizzle-pg-expressions";
          pnpm = pkgs.pnpm_12;
        };
      });

      devShells = forEachSystem (pkgs: {
        default = pkgs.mkShell {
          packages = [
            dprintOf pkgs
            pkgs.nodejs_26
            pkgs.pnpm_12
          ];
        };
      });
    };
}
