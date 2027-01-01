import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from "@nestjs/swagger";
import {
  AuthenticatedUser,
  CurrentUser,
  GuestToken,
  OptionalJwtAuthGuard,
} from "../../common";
import { CartService } from "./cart.service";
import {
  AddCartItemDto,
  ApplyCouponDto,
  EvaluateCompatibilityDto,
  UpdateCartItemDto,
} from "./dto/cart.dto";

@ApiTags("Cart & Compatibility")
@ApiBearerAuth("JWT-auth")
@ApiHeader({ name: "x-guest-token", required: false, description: "Anonymous guest cart token" })
@Controller("cart")
export class CartController {
  constructor(private readonly cart: CartService) {}

  @Get()
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({ summary: "Get active user or guest cart with totals & compatibility report" })
  getCart(
    @CurrentUser() user: AuthenticatedUser | undefined,
    @GuestToken() guestToken: string | undefined,
  ) {
    return this.cart.getCart({ userId: user?.id, guestToken });
  }

  @Post("items")
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({ summary: "Add variant to cart with live available-stock check" })
  addItem(
    @Body() dto: AddCartItemDto,
    @CurrentUser() user: AuthenticatedUser | undefined,
    @GuestToken() guestToken: string | undefined,
  ) {
    return this.cart.addItem({ userId: user?.id, guestToken }, dto.variantId, dto.quantity);
  }

  @Patch("items/:id")
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({ summary: "Update cart item quantity (0 removes item)" })
  updateItem(
    @Param("id") id: string,
    @Body() dto: UpdateCartItemDto,
    @CurrentUser() user: AuthenticatedUser | undefined,
    @GuestToken() guestToken: string | undefined,
  ) {
    return this.cart.updateItem({ userId: user?.id, guestToken }, id, dto.quantity);
  }

  @Delete("items/:id")
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({ summary: "Remove an item from cart" })
  removeItem(
    @Param("id") id: string,
    @CurrentUser() user: AuthenticatedUser | undefined,
    @GuestToken() guestToken: string | undefined,
  ) {
    return this.cart.removeItem({ userId: user?.id, guestToken }, id);
  }

  @Post("coupon")
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({ summary: "Validate and apply a coupon code server-side" })
  applyCoupon(
    @Body() dto: ApplyCouponDto,
    @CurrentUser() user: AuthenticatedUser | undefined,
    @GuestToken() guestToken: string | undefined,
  ) {
    return this.cart.applyCoupon({ userId: user?.id, guestToken }, dto.code);
  }

  @Delete("coupon")
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({ summary: "Remove active coupon from cart" })
  removeCoupon(
    @CurrentUser() user: AuthenticatedUser | undefined,
    @GuestToken() guestToken: string | undefined,
  ) {
    return this.cart.removeCoupon({ userId: user?.id, guestToken });
  }

  @Get("compatibility")
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({ summary: "Evaluate compatibility and bundle discount for current cart items" })
  getCompatibility(
    @CurrentUser() user: AuthenticatedUser | undefined,
    @GuestToken() guestToken: string | undefined,
  ) {
    return this.cart.getCartCompatibility({ userId: user?.id, guestToken });
  }

  @Post("compatibility/evaluate")
  @ApiOperation({ summary: "Stateless Desk Compatibility Visualizer evaluation for arbitrary variants" })
  evaluateVariants(@Body() dto: EvaluateCompatibilityDto) {
    return this.cart.evaluateVariants(dto.variantIds);
  }

  @Post("bundles/:presetSlug")
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({ summary: "1-click add all variants of a curated Setup Preset bundle to cart" })
  addPresetBundle(
    @Param("presetSlug") presetSlug: string,
    @CurrentUser() user: AuthenticatedUser | undefined,
    @GuestToken() guestToken: string | undefined,
  ) {
    return this.cart.addPresetBundle({ userId: user?.id, guestToken }, presetSlug);
  }
}
