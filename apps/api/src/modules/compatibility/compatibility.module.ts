import { Global, Module } from "@nestjs/common";
import { CompatibilityService } from "./compatibility.service";

@Global()
@Module({
  providers: [CompatibilityService],
  exports: [CompatibilityService],
})
export class CompatibilityModule {}
