package ro.damaris.menubuilder.visitors;

import ro.damaris.menubuilder.dto.MenuSummaryResponse;
import ro.damaris.menubuilder.models.BaseElement;
import ro.damaris.menubuilder.models.Category;
import ro.damaris.menubuilder.models.Drink;
import ro.damaris.menubuilder.models.DrinkPhoto;
import ro.damaris.menubuilder.models.DrinkPhotoProxy;
import ro.damaris.menubuilder.models.FlavorNote;
import ro.damaris.menubuilder.models.Menu;
import ro.damaris.menubuilder.models.MenuSection;
import ro.damaris.menubuilder.models.NutritionAndPrep;
import ro.damaris.menubuilder.models.Price;

import java.math.BigDecimal;
import java.math.RoundingMode;

public class MenuSummaryVisitor implements MenuVisitor {

    private Long rootId;
    private String rootType;
    private String rootName;

    private int totalNodes;
    private int totalCategories;
    private int totalDrinks;
    private int totalFlavorNotes;
    private int totalPhotos;

    private int priceCount;
    private double totalPrice;
    private double minPrice = Double.POSITIVE_INFINITY;
    private double maxPrice = Double.NEGATIVE_INFINITY;

    private int nutritionCount;
    private int totalCalories;
    private int totalPrepTimeMinutes;

    @Override
    public void visit(Menu menu) {
        recordRoot(menu, "Menu", menu.getName());
        totalNodes++;
        visitChildren(menu);
    }

    @Override
    public void visit(Category category) {
        recordRoot(category, "Category", category.getName());
        totalNodes++;
        totalCategories++;
        visitChildren(category);
    }

    @Override
    public void visit(Drink drink) {
        recordRoot(drink, "Drink", drink.getName());
        totalNodes++;
        totalDrinks++;
        visitChildren(drink);
    }

    @Override
    public void visit(FlavorNote flavorNote) {
        recordRoot(flavorNote, "FlavorNote", null);
        totalNodes++;
        totalFlavorNotes++;
    }

    @Override
    public void visit(DrinkPhoto drinkPhoto) {
        recordRoot(drinkPhoto, "DrinkPhoto", null);
        totalNodes++;
        totalPhotos++;
    }

    @Override
    public void visit(DrinkPhotoProxy drinkPhotoProxy) {
        // Virtual Proxy: nu apelăm loadPhoto() pentru statistici, evitând încărcarea imaginii reale.
        recordRoot(drinkPhotoProxy, "DrinkPhotoProxy", null);
        totalNodes++;
        totalPhotos++;
    }

    @Override
    public void visit(Price price) {
        recordRoot(price, "Price", null);
        totalNodes++;
        double amount = price.getAmount();
        priceCount++;
        totalPrice += amount;
        if (amount < minPrice) {
            minPrice = amount;
        }
        if (amount > maxPrice) {
            maxPrice = amount;
        }
    }

    @Override
    public void visit(NutritionAndPrep nutritionAndPrep) {
        recordRoot(nutritionAndPrep, "NutritionAndPrep", null);
        totalNodes++;
        nutritionCount++;
        totalCalories += nutritionAndPrep.getCalories();
        totalPrepTimeMinutes += nutritionAndPrep.getPrepTimeMinutes();
    }

    public MenuSummaryResponse toResponse() {
        double safeTotalPrice = priceCount > 0 ? round2(totalPrice) : 0.0;
        double safeAveragePrice = priceCount > 0 ? round2(totalPrice / priceCount) : 0.0;
        double safeMinPrice = priceCount > 0 ? round2(minPrice) : 0.0;
        double safeMaxPrice = priceCount > 0 ? round2(maxPrice) : 0.0;

        double safeAverageCalories = nutritionCount > 0 ? round2((double) totalCalories / nutritionCount) : 0.0;
        double safeAveragePrepTime = nutritionCount > 0 ? round2((double) totalPrepTimeMinutes / nutritionCount) : 0.0;

        return MenuSummaryResponse.builder()
                .rootId(rootId)
                .rootType(rootType)
                .rootName(rootName)
                .totalNodes(totalNodes)
                .totalCategories(totalCategories)
                .totalDrinks(totalDrinks)
                .totalFlavorNotes(totalFlavorNotes)
                .totalPhotos(totalPhotos)
                .totalPrice(safeTotalPrice)
                .averagePrice(safeAveragePrice)
                .minPrice(safeMinPrice)
                .maxPrice(safeMaxPrice)
                .totalCalories(totalCalories)
                .averageCalories(safeAverageCalories)
                .totalPrepTimeMinutes(totalPrepTimeMinutes)
                .averagePrepTimeMinutes(safeAveragePrepTime)
                .build();
    }

    private void recordRoot(BaseElement element, String type, String name) {
        if (rootType == null) {
            this.rootId = element.getId();
            this.rootType = type;
            this.rootName = name;
        }
    }

    private void visitChildren(MenuSection section) {
        if (section.getChildren() != null) {
            for (BaseElement child : section.getChildren()) {
                child.accept(this);
            }
        }
    }

    private static double round2(double value) {
        return BigDecimal.valueOf(value)
                .setScale(2, RoundingMode.HALF_UP)
                .doubleValue();
    }
}
