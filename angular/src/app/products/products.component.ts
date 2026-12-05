import { ChangeDetectionStrategy, Component, effect, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { ProductCardComponent } from '../product-card/product-card.component';
import { CatalogService, CategoryDto, CollectionDto, ProductFilters } from '../catalog.service';
import { Product } from '../models';

const toSlug = (value: string) => value.toLowerCase().trim().replace(/\s+/g, '-');

@Component({
  selector: 'app-products',
  standalone: true,
  imports: [ProductCardComponent],
  templateUrl: './products.component.html',
  styleUrl: './products.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductsComponent {
  categories = signal<CategoryDto[]>([]);
  collections = signal<CollectionDto[]>([]);
  category = signal('');
  collection = signal('');
  search = signal('');
  sort = signal<NonNullable<ProductFilters['sort']>>('featured');
  loading = signal(true);
  filtered = signal<Product[]>([]);

  constructor(private catalog: CatalogService, route: ActivatedRoute) {
    this.catalog.getCategories().subscribe({
      next: (cats) => this.categories.set(cats),
    });
    this.catalog.getCollections().subscribe({
      next: (cols) => this.collections.set(cols),
    });

    route.queryParamMap.subscribe((params) => {
      this.category.set(params.get('category') ?? '');
      this.collection.set(params.get('collection') ?? '');
      const sortParam = params.get('sort');
      this.sort.set(
        sortParam === 'new' ? 'featured' : ((sortParam as NonNullable<ProductFilters['sort']>) ?? 'featured'),
      );
    });

    // Re-fetches from the API whenever any filter signal changes (query-param
    // driven or from the filter buttons below), instead of filtering a
    // preloaded array client-side.
    effect((onCleanup) => {
      const filters: ProductFilters = {
        category: this.category().trim() || undefined,
        collection: this.collection().trim() || undefined,
        search: this.search().trim() || undefined,
        sort: this.sort(),
      };
      this.loading.set(true);
      const sub = this.catalog.getProducts(filters).subscribe({
        next: (products) => {
          this.filtered.set(products);
          this.loading.set(false);
        },
        error: () => {
          this.filtered.set([]);
          this.loading.set(false);
        },
      });
      onCleanup(() => sub.unsubscribe());
    });
  }

  isSelected(selectedValue: string, item: { slug: string; name: string }): boolean {
    const current = selectedValue.trim().toLowerCase();
    if (!current) return false;
    const itemSlug = item.slug.toLowerCase();
    return current === itemSlug || current === item.name.toLowerCase() || toSlug(current) === itemSlug;
  }

  toggleCategory(cat: CategoryDto): void {
    this.category.set(this.isSelected(this.category(), cat) ? '' : cat.slug);
  }

  toggleCollection(col: CollectionDto): void {
    this.collection.set(this.isSelected(this.collection(), col) ? '' : col.slug);
  }

  resetFilters(): void {
    this.category.set('');
    this.collection.set('');
    this.search.set('');
  }
}
