import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { Role } from "@prisma/client";
import {
  AuthenticatedUser,
  CurrentUser,
  DemoProtected,
  DemoSandboxGuard,
  JwtAuthGuard,
  Roles,
  RolesGuard,
} from "../../common";
import {
  CompareProductsDto,
  CreateProductDto,
  QueryProductsDto,
  UpdateProductDto,
} from "./dto/products.dto";
import { ProductsService } from "./products.service";

@ApiTags("Catalog")
@Controller()
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get("products")
  @ApiOperation({ summary: "List & filter products with faceted filters and keyword search" })
  findAll(@Query() query: QueryProductsDto) {
    return this.products.findAll(query);
  }

  @Get("products/compare")
  @ApiOperation({ summary: "Compare 2 to 3 products side by side across normalized specs" })
  compare(@Query() query: CompareProductsDto) {
    return this.products.compare(query.ids);
  }

  @Get("products/:slug")
  @ApiOperation({ summary: "Get full product details, variants, reviews, and JSON-LD" })
  findBySlug(@Param("slug") slug: string, @Query("locale") locale?: "en" | "bn") {
    return this.products.findBySlug(slug, locale === "bn" ? "bn" : "en");
  }

  @Get("setup-presets")
  @ApiOperation({ summary: "Get curated desk setup presets with 10% bundle discount & compatibility" })
  findSetupPresets() {
    return this.products.findSetupPresets();
  }

  @Post("admin/products")
  @UseGuards(JwtAuthGuard, RolesGuard, DemoSandboxGuard)
  @Roles(Role.ADMIN)
  @DemoProtected("PRODUCT_CREATE")
  @ApiBearerAuth("JWT-auth")
  @ApiOperation({ summary: "Admin: create a new product (blocked in Demo Sandbox mode)" })
  adminCreate(@Body() dto: CreateProductDto, @CurrentUser() user: AuthenticatedUser) {
    return this.products.adminCreate(dto, user);
  }

  @Patch("admin/products/:id")
  @UseGuards(JwtAuthGuard, RolesGuard, DemoSandboxGuard)
  @Roles(Role.ADMIN)
  @DemoProtected("PRODUCT_UPDATE")
  @ApiBearerAuth("JWT-auth")
  @ApiOperation({ summary: "Admin: update a product (blocked in Demo Sandbox mode)" })
  adminUpdate(
    @Param("id") id: string,
    @Body() dto: UpdateProductDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.products.adminUpdate(id, dto, user);
  }

  @Delete("admin/products/:id")
  @UseGuards(JwtAuthGuard, RolesGuard, DemoSandboxGuard)
  @Roles(Role.ADMIN)
  @DemoProtected("PRODUCT_DELETE")
  @ApiBearerAuth("JWT-auth")
  @ApiOperation({ summary: "Admin: delete a product (blocked in Demo Sandbox mode)" })
  adminDelete(@Param("id") id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.products.adminDelete(id, user);
  }
}
