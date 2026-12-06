package ro.damaris.menubuilder.visitors;

import ro.damaris.menubuilder.models.Category;
import ro.damaris.menubuilder.models.Drink;
import ro.damaris.menubuilder.models.DrinkPhoto;
import ro.damaris.menubuilder.models.DrinkPhotoProxy;
import ro.damaris.menubuilder.models.FlavorNote;
import ro.damaris.menubuilder.models.Menu;
import ro.damaris.menubuilder.models.NutritionAndPrep;
import ro.damaris.menubuilder.models.Price;

public interface MenuVisitor {

    void visit(Menu menu);

    void visit(Category category);

    void visit(Drink drink);

    void visit(FlavorNote flavorNote);

    void visit(DrinkPhoto drinkPhoto);

    void visit(DrinkPhotoProxy drinkPhotoProxy);

    void visit(Price price);

    void visit(NutritionAndPrep nutritionAndPrep);
}
