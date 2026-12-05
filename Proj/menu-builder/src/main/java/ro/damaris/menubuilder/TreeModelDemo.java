package ro.damaris.menubuilder;

import ro.damaris.menubuilder.models.Category;
import ro.damaris.menubuilder.models.Drink;
import ro.damaris.menubuilder.models.DrinkPhotoProxy;
import ro.damaris.menubuilder.models.FlavorNote;
import ro.damaris.menubuilder.models.Menu;
import ro.damaris.menubuilder.models.NutritionAndPrep;
import ro.damaris.menubuilder.models.Price;
import ro.damaris.menubuilder.strategies.FormatStrategy;
import ro.damaris.menubuilder.strategies.QuoteFormatStrategy;
import ro.damaris.menubuilder.strategies.UppercaseFormatStrategy;

public class TreeModelDemo {

    public static void main(String[] args) {
        long buildStart = System.currentTimeMillis();

        FormatStrategy uppercaseStrategy = new UppercaseFormatStrategy();
        FormatStrategy quoteStrategy = new QuoteFormatStrategy();

        Menu winterMenu = new Menu("Meniu de Iarnă");

        Category espressoBar = new Category("Espresso Bar");
        Drink spicedLatte = new Drink("Gingerbread Oat Latte");
        spicedLatte.add(new FlavorNote("Note calde de turtă dulce, scorțișoară și espresso prăjit mediu", uppercaseStrategy));
        spicedLatte.add(new DrinkPhotoProxy("https://cdn.menubuilder.ro/images/gingerbread-oat-latte.jpg"));
        spicedLatte.add(new Price(21.50));
        spicedLatte.add(new NutritionAndPrep(195, 4));
        espressoBar.add(spicedLatte);

        Category signatureCocktails = new Category("Signature Cocktails");
        Drink winterNegroni = new Drink("Spiced Orange Negroni");
        winterNegroni.add(new FlavorNote("Infuzie de portocală caramelizată, cuișoare și bitter artizanal", quoteStrategy));
        winterNegroni.add(new DrinkPhotoProxy("https://cdn.menubuilder.ro/images/spiced-orange-negroni.jpg"));
        winterNegroni.add(new Price(38.00));
        winterNegroni.add(new NutritionAndPrep(220, 6));
        signatureCocktails.add(winterNegroni);

        winterMenu.add(espressoBar);
        winterMenu.add(signatureCocktails);

        long buildElapsed = System.currentTimeMillis() - buildStart;
        System.out.println("=== Arbore construit în " + buildElapsed + " ms (imaginile NU au fost încărcate încă) ===");
        System.out.println();

        System.out.println("=== Prima afișare (declanșează lazy-loading în DrinkPhotoProxy) ===");
        long firstPrintStart = System.currentTimeMillis();
        winterMenu.print("");
        long firstPrintElapsed = System.currentTimeMillis() - firstPrintStart;
        System.out.println("--- Durată prima afișare: " + firstPrintElapsed + " ms ---");
        System.out.println();

        System.out.println("=== A doua afișare (imaginile sunt deja încărcate / cache în Proxy) ===");
        long secondPrintStart = System.currentTimeMillis();
        winterMenu.print("");
        long secondPrintElapsed = System.currentTimeMillis() - secondPrintStart;
        System.out.println("--- Durată a doua afișare: " + secondPrintElapsed + " ms ---");
    }
}
