import React, { useState, useMemo, useEffect } from "react";
import { Link } from "react-router-dom";
import { subscribeToProducts } from "../services/productService";
import { ProductCard } from "../components/ProductCard";
import { Search, SlidersHorizontal, CheckCircle2, Sparkles, Package, PlusCircle } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export const Store = () => {
  const { currentUser, userRole } = useAuth();
  const [products, setProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState("newest");

  useEffect(() => {
    const unsubscribe = subscribeToProducts(
      (list) => {
        setProducts(list);
        setLoadingProducts(false);
      },
      () => {
        setLoadingProducts(false);
      }
    );
    return unsubscribe;
  }, []);

  const categories = useMemo(() => {
    const dynamic = products.map((p) => p.category).filter(Boolean);
    return ["All", ...Array.from(new Set(dynamic))];
  }, [products]);

  const filteredProducts = useMemo(() => {
    return products
      .filter((item) => {
        const matchCat = selectedCategory === "All" || item.category === selectedCategory;
        const matchSearch =
          (item.name || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
          (item.description || "").toLowerCase().includes(searchQuery.toLowerCase());
        return matchCat && matchSearch;
      })
      .sort((a, b) => {
        if (sortBy === "price-low") return Number(a.price) - Number(b.price);
        if (sortBy === "price-high") return Number(b.price) - Number(a.price);
        return 0; // newest (already ordered desc by createdAt from Firestore)
      });
  }, [products, selectedCategory, searchQuery, sortBy]);

  return (
    <div className="pb-24">
      {/* Hero Section */}
      <section className="relative bg-[#0d3422] text-white py-14 sm:py-20 overflow-hidden">
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#fff_1px,transparent_1px)] [background-size:16px_16px]" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 text-xs uppercase tracking-widest font-semibold text-emerald-300 mb-3 bg-emerald-950/60 px-3 py-1 rounded-full border border-emerald-800/40">
              <Sparkles size={12} /> Curated 3D Storefront
            </span>
            <h1 className="text-3xl sm:text-5xl font-serif font-light tracking-tight text-white leading-tight">
              Quiet elegance for <br />
              <span className="italic font-normal">conscious everyday living</span>.
            </h1>
            <p className="mt-4 text-sm sm:text-base text-neutral-300 leading-relaxed max-w-xl">
              Explore thoughtfully crafted pieces and customize materials in interactive 3D directly in your browser.
            </p>

            {currentUser && (
              <div className="mt-6 flex items-center gap-2 text-xs text-emerald-200 bg-emerald-900/50 backdrop-blur-sm border border-emerald-700/50 rounded-lg p-2.5 max-w-md">
                <CheckCircle2 size={16} className="text-emerald-400 flex-shrink-0" />
                <span>
                  Logged in as <strong>{currentUser.email}</strong> • Role:{" "}
                  <strong className="capitalize">{userRole || "user"}</strong>
                </span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Main Catalog Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10">
        {loadingProducts ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-96 bg-white rounded-xl border border-neutral-200/60 animate-pulse"
              />
            ))}
          </div>
        ) : products.length === 0 ? (
          /* Clean Empty State when Admin has not uploaded any products yet */
          <div className="py-24 text-center bg-white rounded-2xl border border-neutral-200/80 p-8 max-w-2xl mx-auto">
            <div className="w-16 h-16 rounded-full bg-emerald-50 text-[#0d3422] flex items-center justify-center mx-auto mb-4">
              <Package size={30} />
            </div>
            <h2 className="text-xl font-serif font-semibold text-neutral-900">
              No Products Available Yet
            </h2>
            <p className="text-xs sm:text-sm text-neutral-500 mt-2 max-w-md mx-auto leading-relaxed">
              The catalog is currently empty. Products uploaded by the administrator will appear here automatically.
            </p>
            {userRole === "admin" && (
              <Link
                to="/admin/upload-product"
                className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 bg-[#0d3422] hover:bg-[#15462e] text-white text-xs font-semibold uppercase tracking-wider rounded-lg transition shadow-sm"
              >
                <PlusCircle size={15} /> Upload Your First Product
              </Link>
            )}
          </div>
        ) : (
          <>
            {/* Filters and Controls Bar */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-8 border-b border-neutral-200">
              <div className="flex items-center gap-2 overflow-x-auto pb-2 md:pb-0 scrollbar-none">
                {categories.map((category) => (
                  <button
                    key={category}
                    onClick={() => setSelectedCategory(category)}
                    className={`text-xs uppercase tracking-wider font-semibold px-4 py-2 rounded-full transition whitespace-nowrap ${
                      selectedCategory === category
                        ? "bg-[#0d3422] text-white shadow-sm"
                        : "bg-white text-neutral-600 border border-neutral-200 hover:border-neutral-300 hover:bg-neutral-50"
                    }`}
                  >
                    {category}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-3">
                <div className="relative flex-1 sm:w-64">
                  <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
                  <input
                    type="text"
                    placeholder="Search catalog..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-neutral-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#0d3422] focus:border-[#0d3422]"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <SlidersHorizontal size={14} className="text-neutral-500" />
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="text-xs bg-white border border-neutral-200 rounded-lg px-2.5 py-1.5 text-neutral-700 focus:outline-none focus:ring-1 focus:ring-[#0d3422]"
                  >
                    <option value="newest">Sort: Newest</option>
                    <option value="price-low">Price: Low to High</option>
                    <option value="price-high">Price: High to Low</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Results Count */}
            <div className="py-4 flex justify-between items-center text-xs text-neutral-500">
              <span>Showing {filteredProducts.length} product(s)</span>
              {selectedCategory !== "All" && (
                <button
                  onClick={() => setSelectedCategory("All")}
                  className="text-[#0d3422] font-semibold hover:underline"
                >
                  Reset category filter
                </button>
              )}
            </div>

            {/* Product Grid */}
            {filteredProducts.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
                {filteredProducts.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            ) : (
              <div className="py-20 text-center bg-white rounded-2xl border border-neutral-200/60 p-8">
                <p className="text-base font-serif text-neutral-800">
                  No products match your search
                </p>
                <p className="text-xs text-neutral-400 mt-1">
                  Try refining or clearing your filter criteria.
                </p>
                <button
                  onClick={() => {
                    setSelectedCategory("All");
                    setSearchQuery("");
                  }}
                  className="mt-4 text-xs font-semibold uppercase tracking-wider text-white bg-[#0d3422] px-4 py-2 rounded-lg"
                >
                  Clear All Filters
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
};
