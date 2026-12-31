import { Controller, Get, HttpStatus, Res } from "@nestjs/common";
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import { Response } from "express";
import { HealthService } from "./health.service";

@ApiTags("System")
@Controller("health")
export class HealthController {
  constructor(private readonly health: HealthService) {}

  @Get()
  @ApiOperation({ summary: "Check PostgreSQL and Redis readiness" })
  @ApiResponse({ status: 200, description: "All core services are ready" })
  @ApiResponse({ status: 503, description: "One or more core services are unreachable" })
  async getHealth(@Res() res: Response): Promise<void> {
    const report = await this.health.check();
    const statusCode = report.status === "ok" ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE;
    res.status(statusCode).json(report);
  }
}
