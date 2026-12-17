import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { CatalogService } from '../catalog.service';
import { CartService } from '../cart.service';
import { AuthService } from '../auth.service';
import { ReviewService, ProductReview } from '../review.service';
import { Product } from '../models';

const normalizeColor = (value: string) => value.trim().toLowerCase().replace(/\s+/g, ' ');

@Component({
  selector: 'app-product-detail',
  standalone: true,
  imports: [RouterLink, DecimalPipe],
  templateUrl: './product-detail.component.html',
  styleUrl: './product-detail.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductDetailComponent {
  readonly product = signal<Product | undefined>(undefined);
  readonly loading = signal(true);

  selectedImage = signal('');

  readonly galleryImages = computed(() => {
    const p = this.product();
    if (!p) return [];
    const activeColor = normalizeColor(this.selectedColor());
    const colorEntry = activeColor
      ? p.colorImages?.find((c) => normalizeColor(c.color) === activeColor)
      : undefined;

    if (colorEntry?.images.length) {
      return [...new Set(colorEntry.images.filter(Boolean))];
    }

    const set = new Set<string>();
    if (p.image) set.add(p.image);
    for (const img of p.gallery ?? []) {
      if (img) set.add(img);
    }
    return Array.from(set);
  });

  selectedSize = signal('');
  selectedColor = signal('');
  quantity = signal(1);
  added = signal(false);

  readonly reviews = signal<ProductReview[]>([]);
  readonly reviewsAverage = signal(0);
  readonly reviewsCount = signal(0);
  readonly loadingReviews = signal(true);

  readonly reviewRating = signal(0);
  readonly reviewComment = signal('');
  readonly submittingReview = signal(false);
  readonly reviewError = signal('');
  readonly reviewSubmitted = signal(false);

  constructor(
    private route: ActivatedRoute,
    private catalog: CatalogService,
    public cart: CartService,
    public auth: AuthService,
    private reviewSvc: ReviewService,
  ) {
    this.route.paramMap.subscribe((params) => {
      const id = params.get('id');
      if (!id) return;
      this.loading.set(true);
      this.catalog.getProduct(id).subscribe({
        next: (product) => {
          this.product.set(product);
          const initialColor = product.colors[0] ?? '';
          this.selectedSize.set(product.sizes[0] ?? '');
          this.selectedColor.set(initialColor);
          const initialColorImages = product.colorImages?.find(
            (c) => normalizeColor(c.color) === normalizeColor(initialColor),
          )?.images;
          this.selectedImage.set(initialColorImages?.[0] ?? product.image);
          this.quantity.set(1);
          this.loading.set(false);
        },
        error: () => {
          this.product.set(undefined);
          this.loading.set(false);
        },
      });
      this.loadReviews(id);
    });
  }

  private loadReviews(productId: string): void {
    this.loadingReviews.set(true);
    this.reviewSubmitted.set(false);
    this.reviewSvc.list(productId).subscribe({
      next: (res) => {
        this.reviews.set(res.reviews);
        this.reviewsAverage.set(res.average);
        this.reviewsCount.set(res.count);
        this.loadingReviews.set(false);
      },
      error: () => this.loadingReviews.set(false),
    });
  }

  get hasReviewed(): boolean {
    const userId = this.auth.user()?.id;
    return !!userId && this.reviews().some((r) => r.customerId === userId);
  }

  setReviewRating(value: number): void {
    this.reviewRating.set(value);
  }

  onReviewCommentInput(e: Event): void {
    this.reviewComment.set((e.target as HTMLTextAreaElement).value);
  }

  submitReview(): void {
    const product = this.product();
    if (!product) return;
    if (this.reviewRating() < 1) {
      this.reviewError.set('Please select a star rating.');
      return;
    }
    if (!this.reviewComment().trim()) {
      this.reviewError.set('Please write a short review.');
      return;
    }
    this.reviewError.set('');
    this.submittingReview.set(true);
    this.reviewSvc.submit(product.id, this.reviewRating(), this.reviewComment().trim()).subscribe({
      next: () => {
        this.submittingReview.set(false);
        this.reviewSubmitted.set(true);
        this.reviewRating.set(0);
        this.reviewComment.set('');
        this.loadReviews(product.id);
      },
      error: (err: HttpErrorResponse) => {
        this.submittingReview.set(false);
        this.reviewError.set(err.error?.message ?? 'Could not submit your review. Please try again.');
      },
    });
  }

  selectImage(img: string): void {
    this.selectedImage.set(img);
  }

  selectColor(color: string): void {
    this.selectedColor.set(color);
    const p = this.product();
    if (!p) return;
    const matched = p.colorImages?.find((c) => normalizeColor(c.color) === normalizeColor(color));
    if (matched?.images.length) {
      this.selectedImage.set(matched.images[0]);
    } else {
      this.selectedImage.set(p.image);
    }
  }

  addToCart(): void {
    const product = this.product();
    if (!product) return;
    for (let i = 0; i < this.quantity(); i++) this.cart.add(product, this.selectedSize(), this.selectedColor());
    this.added.set(true);
    setTimeout(() => this.added.set(false), 2200);
  }

  changeQuantity(delta: number): void {
    this.quantity.update((q) => Math.max(1, q + delta));
  }
}
