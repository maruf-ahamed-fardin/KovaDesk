import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Query,
  Res,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { Role } from "@prisma/client";
import type { Response } from "express";
import {
  AuthenticatedUser,
  CurrentUser,
  DemoProtected,
  DemoSandboxGuard,
  JwtAuthGuard,
  OptionalJwtAuthGuard,
  Roles,
  RolesGuard,
} from "../../common";
import { LookupOrderDto, UpdateOrderStatusDto } from "./dto/orders.dto";
import { OrdersService } from "./orders.service";

@ApiTags("Orders")
@Controller()
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get("orders")
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth("JWT-auth")
  @ApiOperation({ summary: "List authenticated customer orders with status timelines" })
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.orders.listForUser(user.id);
  }

  @Get("orders/lookup")
  @ApiOperation({ summary: "Public guest order tracking lookup by orderNumber + email" })
  lookup(@Query() query: LookupOrderDto) {
    return this.orders.publicLookup(query.orderNumber, query.email);
  }

  @Get("orders/:orderNumber")
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth("JWT-auth")
  @ApiOperation({ summary: "Get order details & timeline by orderNumber" })
  getOne(
    @Param("orderNumber") orderNumber: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.orders.getByOrderNumber(orderNumber, user);
  }

  @Get("orders/:orderNumber/invoice")
  @UseGuards(OptionalJwtAuthGuard)
  @ApiBearerAuth("JWT-auth")
  @ApiOperation({ summary: "Download frozen-snapshot PDF invoice for an order" })
  async downloadInvoice(
    @Param("orderNumber") orderNumber: string,
    @Query("email") email: string | undefined,
    @CurrentUser() user: AuthenticatedUser | undefined,
    @Res() res: Response,
  ) {
    const { filename, buffer } = await this.orders.generateInvoicePdfStreamData(
      orderNumber,
      user,
      email,
    );
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.setHeader("Content-Length", String(buffer.length));
    res.send(buffer);
  }

  @Patch("admin/orders/:id/status")
  @UseGuards(JwtAuthGuard, RolesGuard, DemoSandboxGuard)
  @Roles(Role.ADMIN)
  @DemoProtected("ORDER_STATUS_UPDATE")
  @ApiBearerAuth("JWT-auth")
  @ApiOperation({ summary: "Admin: transition order status and append OrderStatusHistory" })
  adminUpdateStatus(
    @Param("id") id: string,
    @Body() dto: UpdateOrderStatusDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.orders.adminUpdateStatus(id, dto, user);
  }
}
