package ro.damaris.menubuilder.models;

import jakarta.persistence.Entity;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import ro.damaris.menubuilder.visitors.MenuVisitor;

import java.util.Locale;

@Entity
@Getter
@Setter
@NoArgsConstructor
public class Price extends BaseElement {

    private double amount;
    private String currency = "RON";

    public Price(double amount) {
        this.amount = amount;
    }

    public Price(double amount, String currency) {
        this.amount = amount;
        this.currency = currency;
    }

    @Override
    public void print(String indent) {
        System.out.printf(Locale.US, "%sPrice: %.2f %s%n", indent, amount, currency);
    }

    @Override
    public void accept(MenuVisitor visitor) {
        visitor.visit(this);
    }
}
