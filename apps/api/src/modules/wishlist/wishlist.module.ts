import {
  Controller,
  Delete,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Post,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { AuthenticatedUser, CurrentUser, JwtAuthGuard } from "../../common";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class WishlistService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string) {
    const items = await this.prisma.wishlistItem.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      include: {
        product: {
          include: { variants: { where: { isActive: true }, take: 1 } },
        },
      },
    });

    return items.map((w) => ({
      id: w.id,
      productId: w.productId,
      slug: w.product.slug,
      titleEn: w.product.titleEn,
      titleBn: w.product.titleBn,
      category: w.product.category,
      basePriceUsd: Number(w.product.basePriceUsd),
      basePriceBdt: Number(w.product.basePriceBdt),
      imageUrl: w.product.variants[0]?.imageUrl ?? null,
      createdAt: w.createdAt,
    }));
  }

  async add(userId: string, productId: string) {
    const product = await this.prisma.product.findUnique({ where: { id: productId } });
    if (!product) {
      throw new NotFoundException({ code: "PRODUCT_NOT_FOUND", message: "Product not found." });
    }
    await this.prisma.wishlistItem.upsert({
      where: { userId_productId: { userId, productId } },
      update: {},
      create: { userId, productId },
    });
    return this.list(userId);
  }

  async remove(userId: string, productId: string) {
    await this.prisma.wishlistItem.deleteMany({ where: { userId, productId } });
    return this.list(userId);
  }
}

@ApiTags("Wishlist")
@ApiBearerAuth("JWT-auth")
@UseGuards(JwtAuthGuard)
@Controller("wishlist")
export class WishlistController {
  constructor(private readonly wishlist: WishlistService) {}

  @Get()
  @ApiOperation({ summary: "List authenticated user wishlist items" })
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.wishlist.list(user.id);
  }

  @Post(":productId")
  @ApiOperation({ summary: "Add product to wishlist" })
  add(@CurrentUser() user: AuthenticatedUser, @Param("productId") productId: string) {
    return this.wishlist.add(user.id, productId);
  }

  @Delete(":productId")
  @ApiOperation({ summary: "Remove product from wishlist" })
  remove(@CurrentUser() user: AuthenticatedUser, @Param("productId") productId: string) {
    return this.wishlist.remove(user.id, productId);
  }
}

@Module({
  controllers: [WishlistController],
  providers: [WishlistService],
  exports: [WishlistService],
})
export class WishlistModule {}
